import {useState} from 'react';
import {useForm} from 'react-hook-form';
import {zodResolver} from '@hookform/resolvers/zod';
import {z} from 'zod';
import {AlertCircle, CheckCircle2, Lock} from 'lucide-react';
import {useApp} from '../../app/AppContext';
import {CodePreview} from '../../components/CodePreview';
import {ConfirmDialog} from '../../components/Overlay';
import {
  Button,
  Field,
  Input,
  PageHeader,
  Panel,
  UnavailableState,
} from '../../components/Primitives';
import {IS_DEV} from '../../lib/env';
import {generateUuid} from '../../lib/utils';

const webhookSchema = z.object({
  signature: z.string().trim().min(1, 'X-Signature header is required.'),
  event_id: z.string().trim().min(1, 'Event ID is required.'),
  order_id: z.string().trim().min(1, 'Order ID is required.'),
  amount: z.number().finite('Enter a valid amount.'),
});

type WebhookFormValues = z.infer<typeof webhookSchema>;

const CONTRACT_EXAMPLE = {
  headers: {
    'Content-Type': 'application/json',
    'X-Signature': '<server-verified-signature>',
  },
  body: {
    id: 'evt_example_001',
    type: 'payment.succeeded',
    data: {
      order_id: 'ord_example_001',
      amount: 29.0,
    },
  },
};

export function PaymentsPage() {
  const {repos, settings, pushToast} = useApp();
  const [pendingValues, setPendingValues] = useState<WebhookFormValues | null>(null);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ok: boolean; message: string; payload?: unknown} | null>(null);

  const {
    register,
    handleSubmit,
    formState: {errors},
  } = useForm<WebhookFormValues>({
    resolver: zodResolver(webhookSchema),
    defaultValues: {
      signature: '',
      event_id: `evt_${generateUuid().slice(0, 8)}`,
      order_id: '',
      amount: 25.0,
    },
  });

  const handleConfirmSend = async () => {
    if (!pendingValues) return;
    setSending(true);
    setResult(null);
    try {
      const response = await repos.payments.sendWebhook(
        {
          id: pendingValues.event_id,
          type: 'payment.succeeded',
          data: {
            order_id: pendingValues.order_id,
            amount: pendingValues.amount,
          },
        },
        pendingValues.signature,
      );
      setResult({
        ok: true,
        message: 'Webhook accepted by backend (200).',
        payload: response,
      });
      pushToast({
        tone: 'success',
        title: 'Test webhook sent',
        description: `Event ${pendingValues.event_id} delivered.`,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Webhook request failed.';
      setResult({ok: false, message});
      pushToast({tone: 'danger', title: 'Webhook failed', description: message});
    } finally {
      setSending(false);
      setPendingValues(null);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Payments"
        meta="Write-only webhook receiver"
        description="This backend exposes only POST /api/payments/webhook. No checkout, refund, gateway, or payment event history endpoints exist in OpenAPI v0.1.0."
      />

      <UnavailableState
        title="Payment event history unavailable"
        reason="There is no GET endpoint to list payment events, inspect payment statuses, trigger refunds, or configure a payment gateway."
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <Panel className="xl:col-span-6 p-4 flex flex-col gap-3">
          <div>
            <h2 className="text-[14px] font-semibold text-ink">Webhook contract</h2>
            <p className="mt-0.5 text-[12px] text-ink-secondary">
              Exact OpenAPI schema for <span className="font-mono">POST /api/payments/webhook</span>. Event <span className="font-mono">type</span> is strictly pinned to <span className="font-mono">const: &quot;payment.succeeded&quot;</span>.
            </p>
          </div>
          <CodePreview title="Request contract" value={CONTRACT_EXAMPLE} />
          <p className="text-[12px] text-ink-secondary">
            Security note: webhook secrets and HMAC signing logic are intentionally excluded from frontend code. Provide a pre-computed <span className="font-mono">X-Signature</span> value when testing in development.
          </p>
        </Panel>

        <Panel className="xl:col-span-6 p-4 flex flex-col gap-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-[14px] font-semibold text-ink">Webhook tester</h2>
              <p className="mt-0.5 text-[12px] text-ink-secondary">
                {IS_DEV
                  ? 'Enabled in development only. Requires confirmation before sending.'
                  : 'Disabled automatically in production builds.'}
              </p>
            </div>
            {!IS_DEV && <Lock className="h-4 w-4 text-ink-muted shrink-0" aria-hidden="true" />}
          </div>

          {result && (
            <div
              role="status"
              className={
                result.ok
                  ? 'rounded-[10px] border border-success-border bg-success-bg p-3 text-[12px] text-success'
                  : 'rounded-[10px] border border-danger-border bg-danger-bg p-3 text-[12px] text-danger'
              }
            >
              <div className="flex items-center gap-2 font-medium">
                {result.ok ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0" />
                )}
                <span>{result.message}</span>
              </div>
              {result.payload !== undefined && (
                <pre className="mt-2 font-mono text-[11px] overflow-x-auto">
                  {JSON.stringify(result.payload, null, 2)}
                </pre>
              )}
            </div>
          )}

          <form
            onSubmit={handleSubmit((vals) => setPendingValues(vals))}
            className="flex flex-col gap-3.5"
            noValidate
          >
            <Field
              label="X-Signature header"
              htmlFor="webhook-signature"
              required
              error={errors.signature?.message}
              hint="Enter a signature computed externally. Never paste signing secrets here."
            >
              <Input
                id="webhook-signature"
                placeholder="Paste X-Signature header value"
                className="font-mono text-[12px]"
                disabled={!IS_DEV || settings.demoMode}
                {...register('signature')}
              />
            </Field>

            <Field label="Event ID" htmlFor="webhook-event-id" required error={errors.event_id?.message}>
              <Input
                id="webhook-event-id"
                className="font-mono text-[12px]"
                disabled={!IS_DEV || settings.demoMode}
                {...register('event_id')}
              />
            </Field>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Order ID" htmlFor="webhook-order-id" required error={errors.order_id?.message}>
                <Input
                  id="webhook-order-id"
                  placeholder="ord_..."
                  className="font-mono text-[12px]"
                  disabled={!IS_DEV || settings.demoMode}
                  {...register('order_id')}
                />
              </Field>
              <Field label="Amount" htmlFor="webhook-amount" required error={errors.amount?.message}>
                <Input
                  id="webhook-amount"
                  type="number"
                  step="any"
                  className="font-mono tabular-nums"
                  disabled={!IS_DEV || settings.demoMode}
                  {...register('amount', {valueAsNumber: true})}
                />
              </Field>
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="font-mono text-[11px] text-ink-muted">
                type: &quot;payment.succeeded&quot;
              </span>
              <Button
                type="submit"
                variant="primary"
                disabled={!IS_DEV || settings.demoMode || sending}
                loading={sending}
              >
                Send test webhook
              </Button>
            </div>
          </form>
        </Panel>
      </div>

      <ConfirmDialog
        open={pendingValues !== null}
        onClose={() => setPendingValues(null)}
        onConfirm={handleConfirmSend}
        loading={sending}
        title="Confirm webhook dispatch"
        confirmLabel="Send webhook"
        description={
          <>
            Send <span className="font-mono">POST /api/payments/webhook</span> for order{' '}
            <strong className="font-mono text-ink">{pendingValues?.order_id}</strong> with amount{' '}
            <strong className="font-mono text-ink">{pendingValues?.amount}</strong> and event type{' '}
            <span className="font-mono">payment.succeeded</span>?
          </>
        }
      />
    </div>
  );
}
