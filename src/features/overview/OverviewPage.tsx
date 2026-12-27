import React, {Suspense} from 'react';
import {Link} from 'react-router-dom';
import {useQuery} from '@tanstack/react-query';
import {ArrowRight, RefreshCw} from 'lucide-react';
import {useApp} from '../../app/AppContext';
import {
  Button,
  EmptyState,
  KpiCard,
  PageHeader,
  Panel,
  Skeleton,
} from '../../components/Primitives';
import {StatusBadge} from '../../components/StatusBadge';
import {Timeline} from '../../components/Timeline';
import {ACTIVE_ORDER_STATUSES} from '../../lib/status';
import {formatAmount, formatCoords, formatTime} from '../../lib/utils';

const LazyOverviewCharts = React.lazy(() => import('./OverviewCharts'));

export function OverviewPage() {
  const {
    settings,
    repos,
    effectiveApiBaseUrl,
    trackedOrders,
    trackedRiders,
    observedEvents,
  } = useApp();

  const healthQuery = useQuery({
    queryKey: ['overview-health', settings.demoMode, effectiveApiBaseUrl],
    queryFn: async ({signal}) => {
      const [root, health, ready] = await Promise.all([
        repos.system.checkHealth('/', signal),
        repos.system.checkHealth('/health', signal),
        repos.system.checkHealth('/ready', signal),
      ]);
      return [root, health, ready];
    },
    retry: false,
    staleTime: 10_000,
  });

  const fetchedOrders = trackedOrders.filter((o) => Boolean(o.lastSnapshot));
  const activeCount = fetchedOrders.filter((o) =>
    ACTIVE_ORDER_STATUSES.has(o.lastSnapshot!.status),
  ).length;
  const deliveredCount = fetchedOrders.filter(
    (o) => o.lastSnapshot!.status === 'DELIVERED',
  ).length;
  const cancelledCount = fetchedOrders.filter(
    (o) => o.lastSnapshot!.status === 'CANCELLED',
  ).length;

  const hasAmounts = fetchedOrders.some((o) => typeof o.lastSnapshot?.total === 'number');
  const totalTrackedAmount = fetchedOrders.reduce(
    (sum, o) => sum + (typeof o.lastSnapshot?.total === 'number' ? o.lastSnapshot.total : 0),
    0,
  );

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Overview"
        meta={settings.demoMode ? 'Scoped to demo fixtures' : 'Scoped to tracked records in this browser'}
        description="The Tomato Live backend has no dashboard aggregate, list-orders, or list-riders endpoints. Every count below reflects only records tracked in this browser; unsupported metrics explicitly say Not available."
        actions={
          <Button
            size="sm"
            variant="secondary"
            loading={healthQuery.isFetching}
            onClick={() => healthQuery.refetch()}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Check health
          </Button>
        }
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
        <KpiCard
          label="Tracked orders"
          value={trackedOrders.length}
          subtext={`${fetchedOrders.length} fetched from API`}
        />
        <KpiCard
          label="Active (tracked)"
          value={activeCount}
          subtext="PLACED, ACCEPTED, READY, PICKED_UP"
        />
        <KpiCard
          label="Delivered (tracked)"
          value={deliveredCount}
          subtext="Status: DELIVERED"
        />
        <KpiCard
          label="Cancelled (tracked)"
          value={cancelledCount}
          subtext="No FAILED enum in OpenAPI"
        />
        <KpiCard
          label="Available riders"
          value="Not available"
          unavailable
          subtext="No list-riders endpoint"
        />
        <KpiCard
          label="Tracked total sum"
          value={hasAmounts ? formatAmount(totalTrackedAmount) : 'Not available'}
          unavailable={!hasAmounts}
          subtext={hasAmounts ? 'Raw sum (currency unspecified)' : 'No fetched orders with total'}
        />
      </div>

      {/* Lazy-loaded Charts */}
      <Suspense fallback={<Skeleton className="h-[270px] w-full" />}>
        <LazyOverviewCharts orders={trackedOrders} />
      </Suspense>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Recent Tracked Orders */}
        <Panel className="xl:col-span-7 overflow-hidden">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <div>
              <h2 className="text-[13px] font-semibold text-ink">Recent tracked orders</h2>
              <p className="text-[11px] text-ink-muted">Tracked in this browser</p>
            </div>
            <Link
              to="/orders"
              className="inline-flex items-center gap-1 text-[12px] font-medium text-ink-secondary hover:text-ink"
            >
              View orders
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="p-4">
            {trackedOrders.length === 0 ? (
              <EmptyState
                title="No tracked orders yet"
                description="Create an order or look up an Order ID in Orders to populate this overview."
                className="py-8"
                action={
                  <Link
                    to="/orders"
                    className="inline-flex h-8 items-center rounded-[9px] bg-accent-solid px-3 text-[12px] font-medium text-white hover:bg-accent-solid-hover"
                  >
                    Go to Orders
                  </Link>
                }
              />
            ) : (
              <ul className="divide-y divide-border">
                {trackedOrders.slice(0, 6).map((o) => (
                  <li key={o.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <Link
                        to={`/orders/${encodeURIComponent(o.id)}`}
                        className="font-mono text-[12px] font-medium text-ink hover:text-accent hover:underline underline-offset-2 truncate block"
                      >
                        {o.id}
                      </Link>
                      <span className="text-[11px] text-ink-muted font-mono tabular-nums">
                        Total: {formatAmount(o.lastSnapshot?.total)} · Rider:{' '}
                        {o.lastSnapshot?.rider_id ?? '—'}
                      </span>
                    </div>
                    {o.lastSnapshot?.status ? (
                      <StatusBadge status={o.lastSnapshot.status} />
                    ) : (
                      <span className="text-[12px] text-ink-muted">Unfetched</span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Panel>

        {/* System Health + Tracked Riders */}
        <div className="xl:col-span-5 flex flex-col gap-4">
          <Panel className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <h2 className="text-[13px] font-semibold text-ink">System health</h2>
              <Link
                to="/system"
                className="inline-flex items-center gap-1 text-[12px] font-medium text-ink-secondary hover:text-ink"
              >
                Explorer
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="divide-y divide-border">
              {healthQuery.isLoading ? (
                <div className="p-4 flex flex-col gap-2">
                  <Skeleton className="h-8 w-full" />
                  <Skeleton className="h-8 w-full" />
                  <Skeleton className="h-8 w-full" />
                </div>
              ) : (
                (healthQuery.data ?? []).map((item) => (
                  <div
                    key={item.endpoint}
                    className="flex items-center justify-between gap-3 px-4 py-2.5 text-[12px]"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono font-medium text-ink">{item.endpoint}</span>
                      <span
                        className={
                          item.ok
                            ? 'text-success font-medium'
                            : 'text-danger font-medium'
                        }
                      >
                        {item.ok ? `OK (${item.status})` : item.status ? `Error (${item.status})` : 'Unreachable'}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-ink-muted tabular-nums shrink-0">
                      {item.latencyMs != null ? `${item.latencyMs}ms` : '—'} · {formatTime(item.checkedAt)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </Panel>

          <Panel className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <div>
                <h2 className="text-[13px] font-semibold text-ink">Tracked riders</h2>
                <p className="text-[11px] text-ink-muted">No availability endpoint</p>
              </div>
              <Link
                to="/riders"
                className="inline-flex items-center gap-1 text-[12px] font-medium text-ink-secondary hover:text-ink"
              >
                Manage
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="p-4">
              {trackedRiders.length === 0 ? (
                <p className="text-[12px] text-ink-secondary">No riders tracked in this browser yet.</p>
              ) : (
                <ul className="flex flex-col gap-2 text-[12px]">
                  {trackedRiders.slice(0, 5).map((r) => (
                    <li key={r.id} className="flex items-center justify-between gap-2">
                      <Link
                        to={`/riders?rider=${encodeURIComponent(r.id)}`}
                        className="font-mono text-ink hover:text-accent hover:underline underline-offset-2 truncate"
                      >
                        {r.id}
                      </Link>
                      <span className="font-mono text-[11px] text-ink-muted tabular-nums shrink-0">
                        {r.lastKnownLocation
                          ? formatCoords(r.lastKnownLocation.lat, r.lastKnownLocation.lng)
                          : '—'}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Panel>
        </div>
      </div>

      {/* Session Activity Feed */}
      <Panel className="p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
          <h2 className="text-[13px] font-semibold text-ink">Session activity feed</h2>
          <span className="text-[11px] text-ink-muted">
            {settings.demoMode ? 'Demo fixtures' : 'Events observed in this browser session only'}
          </span>
        </div>
        <Timeline
          events={observedEvents.slice(0, 10)}
          emptyMessage="No order mutations or SSE events observed yet in this session."
        />
      </Panel>
    </div>
  );
}
