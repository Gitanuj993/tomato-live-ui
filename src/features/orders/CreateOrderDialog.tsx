import {useState} from 'react';
import {useFieldArray, useForm} from 'react-hook-form';
import {zodResolver} from '@hookform/resolvers/zod';
import {z} from 'zod';
import {AlertCircle, Plus, RefreshCw, Trash2} from 'lucide-react';
import {useApp} from '../../app/AppContext';
import {Dialog} from '../../components/Overlay';
import {Button, Field, Input} from '../../components/Primitives';
import {generateUuid} from '../../lib/utils';
import {isApiError} from '../../services/errors';
import type {OrderResponse} from '../../types/domain';

const createOrderSchema = z.object({
  idempotencyKey: z.string().trim().min(1, 'Idempotency-Key header is required.'),
  restaurant_id: z.string().trim().min(1, 'Restaurant ID is required.'),
  delivery_lat: z.number().min(-90, 'Must be >= -90').max(90, 'Must be <= 90'),
  delivery_lng: z.number().min(-180, 'Must be >= -180').max(180, 'Must be <= 180'),
  items: z
    .array(
      z.object({
        name: z.string().trim().min(1, 'Item name is required.'),
        quantity: z.number().int('Must be an integer.').gt(0, 'Must be > 0.'),
        unit_price: z.number().gt(0, 'Must be > 0.'),
      }),
    )
    .min(1, 'Add at least one order item.'),
});

type CreateOrderFormValues = z.infer<typeof createOrderSchema>;

export function CreateOrderDialog({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (order: OrderResponse) => void;
}) {
  const {repos, settings, recordOrder, addObservedEvent, pushNotification, pushToast} = useApp();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    reset,
    formState: {errors, isSubmitting},
  } = useForm<CreateOrderFormValues>({
    resolver: zodResolver(createOrderSchema),
    defaultValues: {
      idempotencyKey: generateUuid(),
      restaurant_id: '',
      delivery_lat: 37.7749,
      delivery_lng: -122.4194,
      items: [{name: '', quantity: 1, unit_price: 10}],
    },
  });

  const {fields, append, remove} = useFieldArray({control, name: 'items'});

  const handleClose = () => {
    setSubmitError(null);
    onClose();
  };

  const onSubmit = async (values: CreateOrderFormValues) => {
    setSubmitError(null);
    const payload = {
      restaurant_id: values.restaurant_id,
      items: values.items,
      delivery_lat: values.delivery_lat,
      delivery_lng: values.delivery_lng,
    };

    try {
      const created = await repos.orders.create(payload, values.idempotencyKey);
      const now = new Date().toISOString();
      recordOrder({
        id: created.id,
        source: 'created',
        lastSnapshot: created,
        lastFetchedAt: now,
        localCreationMeta: {
          restaurant_id: values.restaurant_id,
          items: values.items,
          delivery_lat: values.delivery_lat,
          delivery_lng: values.delivery_lng,
          created_at: now,
          idempotency_key: values.idempotencyKey,
        },
      });
      addObservedEvent({
        orderId: created.id,
        kind: 'created',
        label: `Order created (${created.status})`,
        detail: `Idempotency-Key: ${values.idempotencyKey.slice(0, 12)}…`,
        source: 'session',
        timestamp: now,
      });
      pushNotification({
        tone: 'success',
        title: 'Order created',
        message: `${created.id} returned with status ${created.status}.`,
        href: `/orders/${encodeURIComponent(created.id)}`,
      });
      pushToast({
        tone: 'success',
        title: 'Order created',
        description: `${created.id} (${created.status})`,
      });
      reset({
        idempotencyKey: generateUuid(),
        restaurant_id: '',
        delivery_lat: 37.7749,
        delivery_lng: -122.4194,
        items: [{name: '', quantity: 1, unit_price: 10}],
      });
      onCreated(created);
      onClose();
    } catch (error) {
      if (isApiError(error)) {
        if (error.kind === 'validation') {
          for (const f of error.fieldErrors) {
            if (f.field === 'restaurant_id' || f.field === 'delivery_lat' || f.field === 'delivery_lng') {
              setError(f.field, {message: f.message});
            }
          }
        }
        setSubmitError(
          error.fieldErrors.length > 0
            ? `${error.message} ${error.fieldErrors.map((e) => `${e.field}: ${e.message}`).join(' · ')}`
            : error.message,
        );
      } else {
        setSubmitError('Failed to create order.');
      }
    }
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      title="Create order"
      description="POST /api/orders · Requires HTTPBearer token and Idempotency-Key header."
      maxWidth="max-w-2xl"
      footer={
        <>
          <Button variant="secondary" onClick={handleClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="create-order-form"
            variant="primary"
            loading={isSubmitting}
            disabled={settings.demoMode}
          >
            Create order
          </Button>
        </>
      }
    >
      <form id="create-order-form" onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
        {settings.demoMode && (
          <div className="rounded-[10px] border border-warning-border bg-warning-bg p-3 text-[12px] text-warning">
            Demo Mode is active. Order creation is disabled until Demo Mode is turned off in Settings.
          </div>
        )}

        {submitError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-[10px] border border-danger-border bg-danger-bg p-3 text-[12px] text-danger"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{submitError}</span>
          </div>
        )}

        <Field
          label="Idempotency-Key header"
          htmlFor="order-idempotency-key"
          required
          error={errors.idempotencyKey?.message}
          hint="Preserved if you manually retry this draft. Regenerate for a brand-new order."
        >
          <div className="flex gap-2">
            <Input
              id="order-idempotency-key"
              className="font-mono text-[12px]"
              {...register('idempotencyKey')}
            />
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setValue('idempotencyKey', generateUuid(), {shouldValidate: true})}
              aria-label="Regenerate idempotency key"
              className="h-9"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </Button>
          </div>
        </Field>

        <Field
          label="Restaurant ID"
          htmlFor="order-restaurant-id"
          required
          error={errors.restaurant_id?.message}
        >
          <Input
            id="order-restaurant-id"
            placeholder="e.g. rest_01"
            className="font-mono text-[12px]"
            {...register('restaurant_id')}
          />
        </Field>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field
            label="Delivery latitude (-90 to 90)"
            htmlFor="order-lat"
            required
            error={errors.delivery_lat?.message}
          >
            <Input
              id="order-lat"
              type="number"
              step="any"
              className="font-mono tabular-nums"
              {...register('delivery_lat', {valueAsNumber: true})}
            />
          </Field>
          <Field
            label="Delivery longitude (-180 to 180)"
            htmlFor="order-lng"
            required
            error={errors.delivery_lng?.message}
          >
            <Input
              id="order-lng"
              type="number"
              step="any"
              className="font-mono tabular-nums"
              {...register('delivery_lng', {valueAsNumber: true})}
            />
          </Field>
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-medium text-ink">
              Order items <span className="text-accent">*</span>
            </span>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => append({name: '', quantity: 1, unit_price: 10})}
            >
              <Plus className="h-3.5 w-3.5" />
              Add item
            </Button>
          </div>
          {errors.items?.root?.message && (
            <p role="alert" className="text-[12px] text-danger">
              {errors.items.root.message}
            </p>
          )}
          <div className="flex flex-col gap-2">
            {fields.map((field, index) => (
              <div
                key={field.id}
                className="grid grid-cols-12 gap-2 items-start rounded-[10px] border border-border bg-surface/50 p-2.5"
              >
                <div className="col-span-12 sm:col-span-6">
                  <Input
                    aria-label={`Item ${index + 1} name`}
                    placeholder="Item name"
                    {...register(`items.${index}.name`)}
                  />
                  {errors.items?.[index]?.name?.message && (
                    <p className="mt-1 text-[11px] text-danger">{errors.items[index]?.name?.message}</p>
                  )}
                </div>
                <div className="col-span-5 sm:col-span-2">
                  <Input
                    aria-label={`Item ${index + 1} quantity`}
                    type="number"
                    min={1}
                    step={1}
                    placeholder="Qty"
                    className="tabular-nums"
                    {...register(`items.${index}.quantity`, {valueAsNumber: true})}
                  />
                  {errors.items?.[index]?.quantity?.message && (
                    <p className="mt-1 text-[11px] text-danger">
                      {errors.items[index]?.quantity?.message}
                    </p>
                  )}
                </div>
                <div className="col-span-5 sm:col-span-3">
                  <Input
                    aria-label={`Item ${index + 1} unit price`}
                    type="number"
                    min={0.01}
                    step="any"
                    placeholder="Unit price"
                    className="tabular-nums"
                    {...register(`items.${index}.unit_price`, {valueAsNumber: true})}
                  />
                  {errors.items?.[index]?.unit_price?.message && (
                    <p className="mt-1 text-[11px] text-danger">
                      {errors.items[index]?.unit_price?.message}
                    </p>
                  )}
                </div>
                <div className="col-span-2 sm:col-span-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => remove(index)}
                    disabled={fields.length <= 1}
                    aria-label={`Remove item ${index + 1}`}
                    className="flex h-9 w-8 items-center justify-center rounded-md text-ink-secondary hover:bg-danger-bg hover:text-danger disabled:opacity-35 transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </form>
    </Dialog>
  );
}
