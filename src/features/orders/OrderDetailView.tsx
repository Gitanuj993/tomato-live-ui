import {useEffect, useMemo, useState} from 'react';
import {Link} from 'react-router-dom';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {AlertTriangle, ExternalLink, MapPin, RefreshCw} from 'lucide-react';
import {useApp} from '../../app/AppContext';
import {ConfirmDialog} from '../../components/Overlay';
import {
  Button,
  ErrorState,
  Panel,
  Select,
  Skeleton,
} from '../../components/Primitives';
import {StatusBadge} from '../../components/StatusBadge';
import {Timeline} from '../../components/Timeline';
import {getOrderStatusMeta, ORDER_STATUSES, type OrderStatus} from '../../lib/status';
import {formatAmount, formatCoords, formatDateTime, formatEta, formatTime} from '../../lib/utils';
import {isApiError} from '../../services/errors';

export function OrderDetailView({
  orderId,
  showFullPageLink = false,
}: {
  orderId: string;
  showFullPageLink?: boolean;
}) {
  const {
    repos,
    settings,
    trackedOrders,
    recordOrder,
    recordRider,
    observedEvents,
    addObservedEvent,
    pushNotification,
    pushToast,
  } = useApp();
  const queryClient = useQueryClient();

  const [pendingStatus, setPendingStatus] = useState<OrderStatus | null>(null);
  const [selectedNextStatus, setSelectedNextStatus] = useState<OrderStatus>('ACCEPTED');
  const [conflictBanner, setConflictBanner] = useState<string | null>(null);

  const trackedEntry = useMemo(
    () => trackedOrders.find((o) => o.id === orderId),
    [orderId, trackedOrders],
  );

  const orderQuery = useQuery({
    queryKey: ['order', settings.demoMode, orderId],
    queryFn: ({signal}) => repos.orders.getById(orderId, signal),
    enabled: Boolean(orderId),
    retry: false,
  });

  useEffect(() => {
    if (!orderQuery.data) return;
    const data = orderQuery.data;
    const prevStatus = trackedEntry?.lastSnapshot?.status;
    recordOrder({
      id: data.id,
      source: trackedEntry?.source ?? 'lookup',
      lastSnapshot: data,
      lastFetchedAt: new Date().toISOString(),
    });
    if (data.rider_id) {
      recordRider({id: data.rider_id, source: 'order'});
    }
    if (prevStatus && prevStatus !== data.status) {
      addObservedEvent({
        orderId: data.id,
        kind: 'status_change',
        label: `Status changed: ${prevStatus} → ${data.status}`,
        source: 'session',
      });
    }
    // Keep default selector pointed to a different status when possible
    const nextOption = ORDER_STATUSES.find((s) => s !== data.status) ?? data.status;
    setSelectedNextStatus(nextOption);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderQuery.data?.id, orderQuery.data?.status, orderQuery.data?.rider_id, orderQuery.data?.eta_seconds]);

  const statusMutation = useMutation({
    mutationFn: (nextStatus: OrderStatus) => repos.orders.updateStatus(orderId, nextStatus),
    onSuccess: (updated) => {
      setConflictBanner(null);
      setPendingStatus(null);
      queryClient.setQueryData(['order', settings.demoMode, orderId], updated);
      const prevStatus = trackedEntry?.lastSnapshot?.status;
      recordOrder({
        id: updated.id,
        lastSnapshot: updated,
        lastFetchedAt: new Date().toISOString(),
      });
      addObservedEvent({
        orderId: updated.id,
        kind: 'status_change',
        label: prevStatus
          ? `Status updated: ${prevStatus} → ${updated.status}`
          : `Status updated to ${updated.status}`,
        source: 'session',
      });
      pushNotification({
        tone: 'success',
        title: 'Order status updated',
        message: `${updated.id} is now ${updated.status}.`,
        href: `/orders/${encodeURIComponent(updated.id)}`,
      });
      pushToast({
        tone: 'success',
        title: 'Status updated',
        description: `${updated.id} → ${updated.status}`,
      });
    },
    onError: async (error) => {
      setPendingStatus(null);
      if (isApiError(error) && error.kind === 'conflict') {
        const refreshed = await orderQuery.refetch();
        const latestStatus = refreshed.data?.status;
        setConflictBanner(
          latestStatus
            ? `${error.message} Current server status is now ${latestStatus}.`
            : error.message,
        );
        pushToast({
          tone: 'warning',
          title: 'Status conflict (409)',
          description: 'Refetched the latest order state from the server.',
        });
      } else {
        pushToast({
          tone: 'danger',
          title: 'Status update failed',
          description: error instanceof Error ? error.message : 'Request failed.',
        });
      }
    },
  });

  const order = orderQuery.data ?? trackedEntry?.lastSnapshot;
  const orderEvents = useMemo(
    () => observedEvents.filter((e) => e.orderId === orderId),
    [observedEvents, orderId],
  );

  if (orderQuery.isLoading && !order) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  if (orderQuery.isError && !order) {
    return (
      <ErrorState
        title="Could not fetch order"
        message={
          orderQuery.error instanceof Error
            ? orderQuery.error.message
            : 'Check bearer token and order ID.'
        }
        onRetry={() => orderQuery.refetch()}
      />
    );
  }

  if (!order) {
    return null;
  }

  const statusMeta = getOrderStatusMeta(order.status);

  return (
    <div className="flex flex-col gap-4">
      {conflictBanner && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-[10px] border border-warning-border bg-warning-bg p-3 text-[12px] text-warning"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{conflictBanner}</span>
        </div>
      )}

      {orderQuery.isError && (
        <ErrorState
          title="Refresh failed — showing last snapshot"
          message={orderQuery.error instanceof Error ? orderQuery.error.message : 'Unable to refresh.'}
          onRetry={() => orderQuery.refetch()}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={order.status} showCode />
          {trackedEntry?.lastFetchedAt && (
            <span className="text-[12px] text-ink-muted font-mono tabular-nums">
              Last fetched {formatTime(trackedEntry.lastFetchedAt)}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            loading={orderQuery.isFetching}
            onClick={() => orderQuery.refetch()}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
          <Link
            to={`/tracking?order=${encodeURIComponent(order.id)}`}
            className="inline-flex h-8 items-center gap-1.5 rounded-[10px] border border-border bg-surface-elevated px-3 text-[12px] font-medium text-ink hover:bg-surface transition-colors whitespace-nowrap"
          >
            <MapPin className="h-3.5 w-3.5 text-accent" />
            Live tracking
          </Link>
          {showFullPageLink && (
            <Link
              to={`/orders/${encodeURIComponent(order.id)}`}
              className="inline-flex h-8 items-center gap-1.5 rounded-[10px] border border-border bg-surface-elevated px-3 text-[12px] font-medium text-ink hover:bg-surface transition-colors whitespace-nowrap"
            >
              <ExternalLink className="h-3.5 w-3.5 text-ink-secondary" />
              Full page
            </Link>
          )}
        </div>
      </div>

      {/* Authoritative API OrderResponse */}
      <Panel className="p-4">
        <div className="flex items-baseline justify-between gap-2 mb-3">
          <h3 className="text-[13px] font-semibold text-ink">Order summary</h3>
          <span className="text-[11px] text-ink-muted">Source: GET /api/orders/&#123;order_id&#125;</span>
        </div>
        <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-3 text-[13px]">
          <div>
            <dt className="text-[11px] text-ink-muted">Order ID</dt>
            <dd className="mt-0.5 font-mono text-[12px] text-ink break-all">{order.id}</dd>
          </div>
          <div>
            <dt className="text-[11px] text-ink-muted">Total (raw amount)</dt>
            <dd className="mt-0.5 font-mono tabular-nums text-ink">{formatAmount(order.total)}</dd>
          </div>
          <div>
            <dt className="text-[11px] text-ink-muted">ETA</dt>
            <dd className="mt-0.5 font-mono tabular-nums text-ink">{formatEta(order.eta_seconds)}</dd>
          </div>
          <div>
            <dt className="text-[11px] text-ink-muted">Assigned rider</dt>
            <dd className="mt-0.5 font-mono text-[12px] text-ink">
              {order.rider_id ? (
                <Link
                  to={`/riders?rider=${encodeURIComponent(order.rider_id)}`}
                  className="text-ink underline underline-offset-2 hover:text-accent"
                >
                  {order.rider_id}
                </Link>
              ) : (
                '—'
              )}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] text-ink-muted">Customer</dt>
            <dd className="mt-0.5 text-ink-muted" title="Not returned by OrderResponse schema">
              —
            </dd>
          </div>
          <div>
            <dt className="text-[11px] text-ink-muted">Payment status</dt>
            <dd className="mt-0.5 text-ink-muted" title="No payment read endpoint exists">
              —
            </dd>
          </div>
        </dl>
      </Panel>

      {/* Status Update Control */}
      <Panel className="p-4">
        <div className="flex flex-col gap-1 mb-3">
          <h3 className="text-[13px] font-semibold text-ink">Update order status</h3>
          <p className="text-[12px] text-ink-secondary">
            OpenAPI defines 6 statuses without specifying allowed transitions. Backend enforces valid transitions and returns <span className="font-mono">409</span> on conflict.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <Select
            aria-label="Target order status"
            value={selectedNextStatus}
            onChange={(e) => setSelectedNextStatus(e.target.value as OrderStatus)}
            disabled={settings.demoMode || statusMutation.isPending}
            className="font-mono text-[12px]"
          >
            {ORDER_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status} — {getOrderStatusMeta(status).label}
              </option>
            ))}
          </Select>
          <Button
            variant="primary"
            loading={statusMutation.isPending}
            disabled={settings.demoMode || selectedNextStatus === order.status}
            onClick={() => setPendingStatus(selectedNextStatus)}
          >
            Update status
          </Button>
        </div>
        {settings.demoMode && (
          <p className="mt-2 text-[11px] text-warning">
            Disabled in Demo Mode.
          </p>
        )}
      </Panel>

      {/* Local Creation Metadata (honestly separated) */}
      <Panel className="p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
          <h3 className="text-[13px] font-semibold text-ink">Local creation metadata</h3>
          <span className="text-[11px] text-ink-muted">
            {trackedEntry?.localCreationMeta
              ? trackedEntry.source === 'demo'
                ? 'Demo fixture'
                : 'Saved when created in this browser'
              : 'Not returned by GET /api/orders/{order_id}'}
          </span>
        </div>
        {trackedEntry?.localCreationMeta ? (
          <div className="flex flex-col gap-3 text-[13px]">
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <dt className="text-[11px] text-ink-muted">Restaurant ID</dt>
                <dd className="mt-0.5 font-mono text-[12px] text-ink">
                  {trackedEntry.localCreationMeta.restaurant_id}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-ink-muted">Created locally</dt>
                <dd className="mt-0.5 font-mono text-[12px] tabular-nums text-ink">
                  {formatDateTime(trackedEntry.localCreationMeta.created_at)}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-ink-muted">Delivery coordinates</dt>
                <dd className="mt-0.5 font-mono text-[12px] tabular-nums text-ink">
                  {formatCoords(
                    trackedEntry.localCreationMeta.delivery_lat,
                    trackedEntry.localCreationMeta.delivery_lng,
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-ink-muted">Idempotency-Key</dt>
                <dd className="mt-0.5 font-mono text-[12px] text-ink break-all">
                  {trackedEntry.localCreationMeta.idempotency_key}
                </dd>
              </div>
            </dl>
            <div className="border-t border-border pt-3">
              <p className="text-[11px] text-ink-muted mb-2">Items submitted at creation</p>
              <ul className="flex flex-col gap-1.5">
                {trackedEntry.localCreationMeta.items.map((item, idx) => (
                  <li
                    key={`${item.name}-${idx}`}
                    className="flex items-center justify-between gap-2 text-[12px]"
                  >
                    <span className="text-ink">
                      <span className="font-mono tabular-nums text-ink-secondary mr-1.5">
                        {item.quantity}×
                      </span>
                      {item.name}
                    </span>
                    <span className="font-mono tabular-nums text-ink-secondary">
                      {formatAmount(item.unit_price)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ) : (
          <p className="text-[12px] text-ink-secondary">
            Restaurant ID, items, delivery coordinates, and creation time are not included in{' '}
            <span className="font-mono">OrderResponse</span>. Showing{' '}
            <span className="font-mono">—</span> because this order was looked up by ID rather than created in this browser.
          </p>
        )}
      </Panel>

      {/* Session-Observed Timeline */}
      <Panel className="p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
          <h3 className="text-[13px] font-semibold text-ink">Activity timeline</h3>
          <span className="text-[11px] text-ink-muted">
            Observed this session only (no history endpoint)
          </span>
        </div>
        <Timeline
          events={orderEvents}
          emptyMessage={`Current status is ${statusMeta.label}. No additional changes have been observed in this browser session.`}
        />
      </Panel>

      <ConfirmDialog
        open={pendingStatus !== null}
        onClose={() => setPendingStatus(null)}
        onConfirm={() => {
          if (pendingStatus) statusMutation.mutate(pendingStatus);
        }}
        loading={statusMutation.isPending}
        tone={pendingStatus === 'CANCELLED' ? 'danger' : 'primary'}
        title="Confirm status update"
        confirmLabel={`Set to ${pendingStatus ?? ''}`}
        description={
          <>
            Send <span className="font-mono">POST /api/orders/{order.id}/status</span> to change status from{' '}
            <strong className="font-mono text-ink">{order.status}</strong> to{' '}
            <strong className="font-mono text-ink">{pendingStatus}</strong>?
            {pendingStatus && getOrderStatusMeta(pendingStatus).isTerminal && (
              <p className="mt-2 text-warning">
                This is a terminal state and will stop live tracking streams for this order.
              </p>
            )}
          </>
        }
      />
    </div>
  );
}
