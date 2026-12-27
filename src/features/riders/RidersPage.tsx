import {useState} from 'react';
import {Link, useSearchParams} from 'react-router-dom';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {useForm} from 'react-hook-form';
import {zodResolver} from '@hookform/resolvers/zod';
import {z} from 'zod';
import {Bike, CheckCircle2, MapPin, Plus, RefreshCw, Trash2} from 'lucide-react';
import {useApp} from '../../app/AppContext';
import {ConfirmDialog} from '../../components/Overlay';
import {
  Button,
  EmptyState,
  ErrorState,
  Field,
  Input,
  PageHeader,
  Panel,
  Skeleton,
} from '../../components/Primitives';
import {IS_DEV} from '../../lib/env';
import {cn, formatCoords, formatTime} from '../../lib/utils';
import type {Offer} from '../../types/domain';

const locationSchema = z.object({
  lat: z.number().min(-90, 'Must be >= -90').max(90, 'Must be <= 90'),
  lng: z.number().min(-180, 'Must be >= -180').max(180, 'Must be <= 180'),
});

type LocationFormValues = z.infer<typeof locationSchema>;

export function RidersPage() {
  const {
    repos,
    settings,
    trackedRiders,
    recordRider,
    forgetRider,
    acceptedOffers,
    recordAcceptedOffer,
    addObservedEvent,
    pushNotification,
    pushToast,
  } = useApp();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedRiderId = searchParams.get('rider') ?? trackedRiders[0]?.id ?? '';

  const [newRiderId, setNewRiderId] = useState('');
  const [pendingOffer, setPendingOffer] = useState<Offer | null>(null);
  const [pendingLocation, setPendingLocation] = useState<LocationFormValues | null>(null);

  const selectedRider = trackedRiders.find((r) => r.id === selectedRiderId);

  const offersQuery = useQuery({
    queryKey: ['rider-offers', settings.demoMode, selectedRiderId],
    queryFn: ({signal}) => repos.riders.listOffers(selectedRiderId, signal),
    enabled: Boolean(selectedRiderId),
    retry: false,
  });

  const acceptMutation = useMutation({
    mutationFn: (offer: Offer) => repos.riders.acceptOffer(selectedRiderId, offer.offer_id),
    onSuccess: (res) => {
      setPendingOffer(null);
      recordAcceptedOffer({
        offer_id: res.offer_id,
        order_id: res.order_id,
        rider_id: selectedRiderId,
        status: res.status,
      });
      addObservedEvent({
        orderId: res.order_id,
        kind: 'offer_accepted',
        label: `Offer ${res.offer_id} accepted by ${selectedRiderId}`,
        detail: `Status: ${res.status}`,
        source: 'session',
      });
      pushNotification({
        tone: 'success',
        title: 'Offer accepted',
        message: `Rider ${selectedRiderId} accepted ${res.offer_id} for order ${res.order_id}.`,
      });
      pushToast({
        tone: 'success',
        title: 'Offer accepted',
        description: `${res.offer_id} → ${res.status}`,
      });
      queryClient.invalidateQueries({queryKey: ['rider-offers', settings.demoMode, selectedRiderId]});
    },
    onError: (err) => {
      setPendingOffer(null);
      pushToast({
        tone: 'danger',
        title: 'Accept offer failed',
        description: err instanceof Error ? err.message : 'Request failed.',
      });
    },
  });

  const locationMutation = useMutation({
    mutationFn: (ping: LocationFormValues) => repos.riders.postLocation(selectedRiderId, ping),
    onSuccess: (_data, ping) => {
      setPendingLocation(null);
      recordRider({
        id: selectedRiderId,
        lastKnownLocation: {
          lat: ping.lat,
          lng: ping.lng,
          updatedAt: new Date().toISOString(),
          source: 'dev_ping',
        },
      });
      pushToast({
        tone: 'success',
        title: 'Location ping sent (204)',
        description: `${selectedRiderId}: ${formatCoords(ping.lat, ping.lng)}`,
      });
    },
    onError: (err) => {
      setPendingLocation(null);
      pushToast({
        tone: 'danger',
        title: 'Location ping failed',
        description: err instanceof Error ? err.message : 'Request failed.',
      });
    },
  });

  const {
    register,
    handleSubmit,
    formState: {errors},
  } = useForm<LocationFormValues>({
    resolver: zodResolver(locationSchema),
    defaultValues: {lat: 37.7749, lng: -122.4194},
  });

  const handleAddRider = (e: React.FormEvent) => {
    e.preventDefault();
    const id = newRiderId.trim();
    if (!id) return;
    recordRider({id, source: 'manual'});
    setNewRiderId('');
    setSearchParams({rider: id});
  };

  const riderAcceptedOffers = acceptedOffers.filter((a) => a.rider_id === selectedRiderId);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Riders"
        meta={settings.demoMode ? 'Demo fixtures' : 'Tracked in this browser'}
        description="The backend has no list-riders or rider-profile endpoint. Add rider IDs below to inspect open offers, accept assignments, and send dev-only test locations."
      />

      {/* Add rider by ID */}
      <form onSubmit={handleAddRider} className="flex gap-2 max-w-md">
        <Input
          value={newRiderId}
          onChange={(e) => setNewRiderId(e.target.value)}
          placeholder="Add Rider ID (e.g. rider_123)..."
          aria-label="Add Rider ID"
          className="font-mono text-[12px]"
        />
        <Button type="submit" variant="primary" disabled={!newRiderId.trim() || settings.demoMode}>
          <Plus className="h-4 w-4" />
          Add rider
        </Button>
      </form>

      {trackedRiders.length === 0 ? (
        <EmptyState
          icon={Bike}
          title="No riders tracked in this browser"
          description="Add a Rider ID above, inspect an order that has an assigned rider_id, or generate test actors in API & System Health."
          action={
            <Link
              to="/system"
              className="inline-flex h-9 items-center rounded-[10px] border border-border bg-surface-elevated px-4 text-[13px] font-medium text-ink hover:bg-surface"
            >
              Open API & System Health
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Rider list */}
          <Panel className="lg:col-span-4 overflow-hidden">
            <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
              <h2 className="text-[13px] font-semibold text-ink">Tracked riders</h2>
              <span className="font-mono text-[11px] text-ink-muted tabular-nums">
                {trackedRiders.length}
              </span>
            </div>
            <div className="divide-y divide-border">
              {trackedRiders.map((rider) => {
                const active = rider.id === selectedRiderId;
                return (
                  <div
                    key={rider.id}
                    className={cn(
                      'flex items-center justify-between gap-2 px-4 py-3 transition-colors',
                      active ? 'bg-surface' : 'hover:bg-surface/50',
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => setSearchParams({rider: rider.id})}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="truncate font-mono text-[13px] font-medium text-ink">
                        {rider.id}
                      </p>
                      <p className="mt-0.5 text-[11px] text-ink-muted font-mono tabular-nums truncate">
                        {rider.lastKnownLocation
                          ? formatCoords(rider.lastKnownLocation.lat, rider.lastKnownLocation.lng)
                          : 'Location: —'}
                      </p>
                    </button>
                    {!settings.demoMode && (
                      <button
                        type="button"
                        onClick={() => forgetRider(rider.id)}
                        aria-label={`Remove rider ${rider.id}`}
                        className="rounded-md p-1.5 text-ink-secondary hover:bg-danger-bg hover:text-danger"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </Panel>

          {/* Rider detail */}
          <div className="lg:col-span-8 flex flex-col gap-4">
            {selectedRider && (
              <>
                <Panel className="p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <h2 className="font-mono text-[15px] font-semibold text-ink">
                      {selectedRider.id}
                    </h2>
                    <Button
                      size="sm"
                      variant="secondary"
                      loading={offersQuery.isFetching}
                      onClick={() => offersQuery.refetch()}
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Refresh offers
                    </Button>
                  </div>

                  <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[13px]">
                    <div>
                      <dt className="text-[11px] text-ink-muted">Availability</dt>
                      <dd className="mt-0.5 text-ink-muted" title="Not exposed by OpenAPI">
                        —
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-ink-muted">Active deliveries</dt>
                      <dd className="mt-0.5 text-ink-muted" title="Not exposed by OpenAPI">
                        —
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-ink-muted">Last known location</dt>
                      <dd className="mt-0.5 font-mono text-[12px] tabular-nums text-ink">
                        {selectedRider.lastKnownLocation ? (
                          <>
                            <span>
                              {formatCoords(
                                selectedRider.lastKnownLocation.lat,
                                selectedRider.lastKnownLocation.lng,
                              )}
                            </span>
                            <span className="block text-[11px] text-ink-muted">
                              {selectedRider.lastKnownLocation.source === 'sse'
                                ? 'From SSE stream'
                                : selectedRider.lastKnownLocation.source === 'dev_ping'
                                  ? 'From dev ping'
                                  : 'Demo fixture'}{' '}
                              · {formatTime(selectedRider.lastKnownLocation.updatedAt)}
                            </span>
                          </>
                        ) : (
                          '—'
                        )}
                      </dd>
                    </div>
                  </dl>
                </Panel>

                {/* Open offers */}
                <Panel className="overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2.5">
                    <h3 className="text-[13px] font-semibold text-ink">Open offers</h3>
                    <span className="text-[11px] text-ink-muted">
                      GET /api/riders/&#123;rider_id&#125;/offers
                    </span>
                  </div>
                  <div className="p-4">
                    {offersQuery.isLoading ? (
                      <Skeleton className="h-16 w-full" />
                    ) : offersQuery.isError ? (
                      <ErrorState
                        title="Failed to fetch offers"
                        message={
                          offersQuery.error instanceof Error
                            ? offersQuery.error.message
                            : 'Unable to reach offers endpoint.'
                        }
                        onRetry={() => offersQuery.refetch()}
                      />
                    ) : (offersQuery.data?.offers ?? []).length === 0 ? (
                      <p className="text-[13px] text-ink-secondary">
                        No open offers returned for <span className="font-mono">{selectedRiderId}</span>.
                      </p>
                    ) : (
                      <ul className="flex flex-col gap-2">
                        {(offersQuery.data?.offers ?? []).map((offer) => (
                          <li
                            key={offer.offer_id}
                            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-[10px] border border-border bg-surface/50 p-3"
                          >
                            <div className="flex flex-col gap-0.5 text-[12px]">
                              <span className="font-mono font-medium text-ink">
                                Offer: {offer.offer_id}
                              </span>
                              <span className="text-ink-secondary">
                                Order:{' '}
                                <Link
                                  to={`/orders/${encodeURIComponent(offer.order_id)}`}
                                  className="font-mono text-ink underline underline-offset-2 hover:text-accent"
                                >
                                  {offer.order_id}
                                </Link>
                              </span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <Link
                                to={`/tracking?order=${encodeURIComponent(offer.order_id)}`}
                                className="inline-flex h-8 items-center gap-1 rounded-[8px] border border-border bg-surface-elevated px-2.5 text-[12px] text-ink hover:bg-surface"
                              >
                                <MapPin className="h-3.5 w-3.5 text-ink-secondary" />
                                View on map
                              </Link>
                              <Button
                                size="sm"
                                variant="primary"
                                disabled={settings.demoMode || acceptMutation.isPending}
                                onClick={() => setPendingOffer(offer)}
                              >
                                Accept offer
                              </Button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </Panel>

                {/* Accepted offers (this session only) */}
                {riderAcceptedOffers.length > 0 && (
                  <Panel className="p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                      <h3 className="text-[13px] font-semibold text-ink">Accepted in this session</h3>
                      <span className="text-[11px] text-ink-muted">Session only (no read endpoint)</span>
                    </div>
                    <ul className="flex flex-col gap-2">
                      {riderAcceptedOffers.map((item) => (
                        <li
                          key={`${item.offer_id}-${item.acceptedAt}`}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-success-border bg-success-bg px-3 py-2 text-[12px] text-success"
                        >
                          <span className="inline-flex items-center gap-1.5 font-mono">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {item.offer_id} · {item.order_id}
                          </span>
                          <span className="font-mono">{item.status} · {formatTime(item.acceptedAt)}</span>
                        </li>
                      ))}
                    </ul>
                  </Panel>
                )}

                {/* Dev-only Post Location Ping */}
                {IS_DEV && (
                  <Panel className="p-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
                      <h3 className="text-[13px] font-semibold text-ink">
                        Post test location (development only)
                      </h3>
                      <span className="text-[11px] font-mono text-ink-muted">
                        POST /api/riders/&#123;rider_id&#125;/location → 204
                      </span>
                    </div>
                    <form
                      onSubmit={handleSubmit((vals) => setPendingLocation(vals))}
                      className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
                      noValidate
                    >
                      <Field label="Latitude" htmlFor="rider-lat" error={errors.lat?.message}>
                        <Input
                          id="rider-lat"
                          type="number"
                          step="any"
                          className="font-mono tabular-nums"
                          {...register('lat', {valueAsNumber: true})}
                        />
                      </Field>
                      <Field label="Longitude" htmlFor="rider-lng" error={errors.lng?.message}>
                        <Input
                          id="rider-lng"
                          type="number"
                          step="any"
                          className="font-mono tabular-nums"
                          {...register('lng', {valueAsNumber: true})}
                        />
                      </Field>
                      <Button
                        type="submit"
                        variant="secondary"
                        disabled={settings.demoMode || locationMutation.isPending}
                      >
                        Send ping
                      </Button>
                    </form>
                  </Panel>
                )}
              </>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={pendingOffer !== null}
        onClose={() => setPendingOffer(null)}
        onConfirm={() => {
          if (pendingOffer) acceptMutation.mutate(pendingOffer);
        }}
        loading={acceptMutation.isPending}
        title="Confirm offer acceptance"
        confirmLabel="Accept offer"
        description={
          <>
            Accept offer <strong className="font-mono text-ink">{pendingOffer?.offer_id}</strong> for
            order <strong className="font-mono text-ink">{pendingOffer?.order_id}</strong> on behalf
            of rider <strong className="font-mono text-ink">{selectedRiderId}</strong>?
          </>
        }
      />

      <ConfirmDialog
        open={pendingLocation !== null}
        onClose={() => setPendingLocation(null)}
        onConfirm={() => {
          if (pendingLocation) locationMutation.mutate(pendingLocation);
        }}
        loading={locationMutation.isPending}
        title="Send test location ping"
        confirmLabel="Send location"
        description={
          <>
            Send <span className="font-mono">POST /api/riders/{selectedRiderId}/location</span> with
            coordinates{' '}
            <strong className="font-mono text-ink">
              {pendingLocation ? formatCoords(pendingLocation.lat, pendingLocation.lng) : ''}
            </strong>
            ?
          </>
        }
      />
    </div>
  );
}
