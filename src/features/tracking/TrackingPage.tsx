import React, {Suspense, useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Link, useSearchParams} from 'react-router-dom';
import {MapPin, Pause, Play, RefreshCw, Search} from 'lucide-react';
import {useApp} from '../../app/AppContext';
import {getDemoTrackingSnapshot} from '../../demo/fixtures';
import {
  Button,
  EmptyState,
  Input,
  PageHeader,
  Panel,
  Skeleton,
} from '../../components/Primitives';
import {StatusBadge} from '../../components/StatusBadge';
import {isTerminalStatus} from '../../lib/status';
import {cn, formatCoords, formatEta, formatTime} from '../../lib/utils';
import {apiClient} from '../../services/apiClient';
import {extractTrackingFields, streamOrderTracking} from '../../services/sseClient';
import type {TrackingConnectionState, TrackingStreamEvent} from '../../types/domain';
import type {MapMarkerPoint} from './TrackingMapPanel';

const LazyTrackingMapPanel = React.lazy(() => import('./TrackingMapPanel'));

const CONNECTION_LABELS: Record<TrackingConnectionState, {label: string; cls: string}> = {
  idle: {label: 'Offline', cls: 'border-border bg-surface text-ink-secondary'},
  connecting: {label: 'Connecting', cls: 'border-info-border bg-info-bg text-info'},
  live: {label: 'Live', cls: 'border-success-border bg-success-bg text-success'},
  stale: {label: 'Stale', cls: 'border-warning-border bg-warning-bg text-warning'},
  offline: {label: 'Offline', cls: 'border-danger-border bg-danger-bg text-danger'},
  paused: {label: 'Paused', cls: 'border-border bg-surface text-ink-secondary'},
  ended: {label: 'Ended (terminal)', cls: 'border-border bg-surface text-ink-secondary'},
};

export function TrackingPage() {
  const {
    settings,
    repos,
    trackedOrders,
    recordOrder,
    recordRider,
    addObservedEvent,
  } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeOrderId = searchParams.get('order') ?? '';

  const [inputOrderId, setInputOrderId] = useState(activeOrderId);
  const [connectionState, setConnectionState] = useState<TrackingConnectionState>('idle');
  const [events, setEvents] = useState<TrackingStreamEvent[]>([]);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [lastUpdateAt, setLastUpdateAt] = useState<string | null>(null);
  const [manualPause, setManualPause] = useState(false);
  const [usePollingFallback, setUsePollingFallback] = useState(false);
  const [reconnectToken, setReconnectToken] = useState(0);

  const [status, setStatus] = useState<string | null>(null);
  const [riderId, setRiderId] = useState<string | null>(null);
  const [etaSeconds, setEtaSeconds] = useState<number | null>(null);
  const [riderMarker, setRiderMarker] = useState<MapMarkerPoint | null>(null);
  const [restaurantMarker, setRestaurantMarker] = useState<MapMarkerPoint | null>(null);
  const [destinationMarker, setDestinationMarker] = useState<MapMarkerPoint | null>(null);

  const trackedEntry = useMemo(
    () => trackedOrders.find((o) => o.id === activeOrderId),
    [activeOrderId, trackedOrders],
  );

  const lastUpdateMsRef = useRef<number | null>(null);
  const statusRef = useRef<string | null>(null);
  statusRef.current = status;

  const applyTrackingEvent = useCallback(
    (evt: TrackingStreamEvent, orderId: string) => {
      const nowMs = Date.now();
      lastUpdateMsRef.current = nowMs;
      setLastUpdateAt(evt.receivedAt);
      setEvents((prev) => [evt, ...prev.slice(0, 79)]);

      const fields = extractTrackingFields(evt);
      if (fields.status) {
        setStatus(fields.status);
        if (isTerminalStatus(fields.status)) {
          setConnectionState('ended');
        }
      }
      if (fields.riderId) {
        setRiderId(fields.riderId);
        recordRider({id: fields.riderId, source: 'order'});
      }
      if (fields.etaSeconds !== undefined) {
        setEtaSeconds(fields.etaSeconds);
      }
      if (fields.riderLat !== undefined && fields.riderLng !== undefined) {
        setRiderMarker({
          lat: fields.riderLat,
          lng: fields.riderLng,
          label: fields.riderId ? `Rider ${fields.riderId}` : 'Rider',
          sublabel: formatCoords(fields.riderLat, fields.riderLng),
        });
        const targetRider = fields.riderId ?? undefined;
        if (targetRider) {
          recordRider({
            id: targetRider,
            source: 'order',
            lastKnownLocation: {
              lat: fields.riderLat,
              lng: fields.riderLng,
              updatedAt: evt.receivedAt,
              source: 'sse',
            },
          });
        }
      }
      if (fields.restaurantLat !== undefined && fields.restaurantLng !== undefined) {
        setRestaurantMarker({
          lat: fields.restaurantLat,
          lng: fields.restaurantLng,
          label: 'Restaurant',
          sublabel: formatCoords(fields.restaurantLat, fields.restaurantLng),
        });
      }
      if (fields.destinationLat !== undefined && fields.destinationLng !== undefined) {
        setDestinationMarker({
          lat: fields.destinationLat,
          lng: fields.destinationLng,
          label: 'Destination',
          sublabel: formatCoords(fields.destinationLat, fields.destinationLng),
        });
      }

      if (!settings.demoMode) {
        addObservedEvent({
          orderId,
          kind:
            evt.event === 'rider_location'
              ? 'rider_location'
              : evt.event === 'eta'
                ? 'eta'
                : evt.event === 'status'
                  ? 'status_change'
                  : 'snapshot',
          label: `SSE ${evt.event}${fields.status ? ` (${fields.status})` : ''}`,
          detail:
            fields.riderLat !== undefined && fields.riderLng !== undefined
              ? formatCoords(fields.riderLat, fields.riderLng)
              : fields.etaSeconds !== undefined
                ? `ETA ${formatEta(fields.etaSeconds)}`
                : undefined,
          source: 'sse',
          timestamp: evt.receivedAt,
        });
      }
    },
    [addObservedEvent, recordRider, settings.demoMode],
  );

  // Reset state when switching order
  useEffect(() => {
    setInputOrderId(activeOrderId);
    setEvents([]);
    setStreamError(null);
    setLastUpdateAt(null);
    lastUpdateMsRef.current = null;
    setStatus(trackedEntry?.lastSnapshot?.status ?? null);
    setRiderId(trackedEntry?.lastSnapshot?.rider_id ?? null);
    setEtaSeconds(trackedEntry?.lastSnapshot?.eta_seconds ?? null);
    setRiderMarker(null);
    setRestaurantMarker(null);
    setDestinationMarker(
      trackedEntry?.localCreationMeta
        ? {
            lat: trackedEntry.localCreationMeta.delivery_lat,
            lng: trackedEntry.localCreationMeta.delivery_lng,
            label: 'Destination (local creation metadata)',
            sublabel: formatCoords(
              trackedEntry.localCreationMeta.delivery_lat,
              trackedEntry.localCreationMeta.delivery_lng,
            ),
          }
        : null,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeOrderId, settings.demoMode]);

  // Monitor staleness while connected
  useEffect(() => {
    if (connectionState !== 'live') return;
    const id = window.setInterval(() => {
      if (lastUpdateMsRef.current && Date.now() - lastUpdateMsRef.current > settings.trackingStaleMs) {
        setConnectionState('stale');
      }
    }, 2_000);
    return () => window.clearInterval(id);
  }, [connectionState, settings.trackingStaleMs]);

  // Primary SSE stream or polling fallback lifecycle
  useEffect(() => {
    if (!activeOrderId) {
      setConnectionState('idle');
      return;
    }

    if (settings.demoMode) {
      const demoEvents = getDemoTrackingSnapshot(activeOrderId);
      for (const evt of demoEvents) {
        applyTrackingEvent(evt, activeOrderId);
      }
      setConnectionState(
        isTerminalStatus(trackedEntry?.lastSnapshot?.status) ? 'ended' : 'live',
      );
      return;
    }

    if (manualPause) {
      setConnectionState('paused');
      return;
    }

    if (isTerminalStatus(statusRef.current)) {
      setConnectionState('ended');
      return;
    }

    let cancelled = false;
    let currentAbort: AbortController | null = null;
    let retryTimer: number | null = null;
    let pollTimer: number | null = null;
    let retryAttempt = 0;

    const clearTimers = () => {
      if (retryTimer !== null) window.clearTimeout(retryTimer);
      if (pollTimer !== null) window.clearInterval(pollTimer);
      retryTimer = null;
      pollTimer = null;
    };

    const startPolling = () => {
      const pollOnce = async () => {
        if (cancelled || document.hidden) return;
        if (isTerminalStatus(statusRef.current)) {
          setConnectionState('ended');
          clearTimers();
          return;
        }
        try {
          setConnectionState((prev) => (prev === 'live' ? 'live' : 'connecting'));
          const snapshot = await repos.orders.getById(activeOrderId);
          if (cancelled) return;
          setStreamError(null);
          setStatus(snapshot.status);
          setRiderId(snapshot.rider_id ?? null);
          setEtaSeconds(snapshot.eta_seconds ?? null);
          const nowIso = new Date().toISOString();
          lastUpdateMsRef.current = Date.now();
          setLastUpdateAt(nowIso);
          recordOrder({
            id: snapshot.id,
            lastSnapshot: snapshot,
            lastFetchedAt: nowIso,
          });
          setConnectionState(isTerminalStatus(snapshot.status) ? 'ended' : 'live');
          if (isTerminalStatus(snapshot.status)) clearTimers();
        } catch (err) {
          if (cancelled) return;
          setStreamError(err instanceof Error ? err.message : 'Polling failed.');
          setConnectionState('offline');
        }
      };

      void pollOnce();
      pollTimer = window.setInterval(pollOnce, settings.pollingFallbackMs);
    };

    const connectSse = () => {
      if (cancelled || document.hidden) {
        if (document.hidden) setConnectionState('paused');
        return;
      }
      if (isTerminalStatus(statusRef.current)) {
        setConnectionState('ended');
        return;
      }

      currentAbort = new AbortController();
      setConnectionState('connecting');
      const url = apiClient.resolveUrl(`/api/orders/${encodeURIComponent(activeOrderId)}/track`);

      void streamOrderTracking({
        url,
        headers: apiClient.getAuthHeaders(true),
        signal: currentAbort.signal,
        callbacks: {
          onOpen: () => {
            if (cancelled) return;
            retryAttempt = 0;
            setStreamError(null);
            setConnectionState('live');
          },
          onEvent: (evt) => {
            if (cancelled) return;
            applyTrackingEvent(evt, activeOrderId);
            if (!isTerminalStatus(extractTrackingFields(evt).status)) {
              setConnectionState('live');
            }
          },
          onError: (err) => {
            if (cancelled) return;
            setStreamError(err.message);
            setConnectionState('offline');
            retryAttempt += 1;
            const delay = Math.min(2_000 * 2 ** (retryAttempt - 1), 30_000);
            retryTimer = window.setTimeout(connectSse, delay);
          },
          onClose: () => {
            if (cancelled) return;
            if (isTerminalStatus(statusRef.current)) {
              setConnectionState('ended');
            } else if (!document.hidden) {
              setConnectionState('stale');
            }
          },
        },
      });
    };

    const handleVisibility = () => {
      if (document.hidden) {
        currentAbort?.abort();
        clearTimers();
        if (!isTerminalStatus(statusRef.current)) {
          setConnectionState('paused');
        }
      } else if (!manualPause && !cancelled) {
        if (usePollingFallback) startPolling();
        else connectSse();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    if (usePollingFallback) {
      startPolling();
    } else {
      connectSse();
    }

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibility);
      currentAbort?.abort();
      clearTimers();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeOrderId, manualPause, usePollingFallback, reconnectToken, settings.demoMode, settings.pollingFallbackMs]);

  const handleTrackSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const id = inputOrderId.trim();
    if (!id) return;
    recordOrder({id, source: 'lookup'});
    setManualPause(false);
    setSearchParams({order: id});
  };

  const hasAnyCoordinates = Boolean(riderMarker || restaurantMarker || destinationMarker);
  const connBadge = CONNECTION_LABELS[connectionState];

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Live Tracking"
        meta="GET /api/orders/{order_id}/track · SSE stream"
        description="Consumes Server-Sent Events (snapshot, status, rider_location, eta). Markers move only when new real coordinates arrive—no simulated motion or invented routes."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                'inline-flex h-8 items-center gap-1.5 rounded-[10px] border px-2.5 text-[12px] font-medium whitespace-nowrap',
                connBadge.cls,
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  'h-1.5 w-1.5 rounded-full',
                  connectionState === 'live'
                    ? 'bg-success'
                    : connectionState === 'stale'
                      ? 'bg-warning'
                      : connectionState === 'offline'
                        ? 'bg-danger'
                        : connectionState === 'connecting'
                          ? 'bg-info'
                          : 'bg-ink-muted',
                )}
              />
              {connBadge.label}
            </span>
            {activeOrderId && !settings.demoMode && (
              <>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setManualPause((p) => !p)}
                >
                  {manualPause ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                  {manualPause ? 'Resume' : 'Pause'}
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setManualPause(false);
                    setReconnectToken((t) => t + 1);
                  }}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Reconnect
                </Button>
              </>
            )}
          </div>
        }
      />

      {/* Order selector */}
      <div className="flex flex-col sm:flex-row gap-2">
        <form onSubmit={handleTrackSubmit} className="flex flex-1 gap-2 max-w-xl">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-ink-muted" />
            <Input
              value={inputOrderId}
              onChange={(e) => setInputOrderId(e.target.value)}
              placeholder="Enter Order ID to track..."
              aria-label="Order ID to track"
              className="pl-8 font-mono text-[12px]"
            />
          </div>
          <Button type="submit" variant="primary" disabled={!inputOrderId.trim()}>
            Track
          </Button>
        </form>

        <label className="inline-flex items-center gap-2 text-[12px] text-ink-secondary cursor-pointer select-none">
          <input
            type="checkbox"
            checked={usePollingFallback}
            onChange={(e) => setUsePollingFallback(e.target.checked)}
            disabled={settings.demoMode}
            className="rounded border-border accent-accent-solid"
          />
          <span>
            Poll <span className="font-mono">GET /api/orders/&#123;id&#125;</span> every{' '}
            {Math.round(settings.pollingFallbackMs / 1000)}s instead of SSE
          </span>
        </label>
      </div>

      {trackedOrders.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
          <span className="text-ink-muted mr-1">Tracked:</span>
          {trackedOrders.slice(0, 6).map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() => {
                setManualPause(false);
                setSearchParams({order: o.id});
              }}
              className={cn(
                'rounded-md border px-2 py-1 font-mono text-[11px] transition-colors',
                o.id === activeOrderId
                  ? 'border-accent-border bg-accent-subtle text-ink font-medium'
                  : 'border-border bg-surface-elevated text-ink-secondary hover:text-ink hover:bg-surface',
              )}
            >
              {o.id}
            </button>
          ))}
        </div>
      )}

      {!activeOrderId ? (
        <EmptyState
          icon={MapPin}
          title="Select an order to open live tracking"
          description="Enter any Order ID above or pick a tracked order to stream real-time SSE updates and display coordinates on the map."
        />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
          {/* Map */}
          <Panel className="xl:col-span-8 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2.5 text-[12px]">
              <span className="font-medium text-ink">Map view</span>
              <div className="flex flex-wrap items-center gap-3 text-ink-secondary">
                <span>R = Rider</span>
                <span aria-hidden="true">·</span>
                <span>P = Restaurant</span>
                <span aria-hidden="true">·</span>
                <span>D = Destination</span>
              </div>
            </div>
            <div className="relative">
              <Suspense fallback={<Skeleton className="h-[440px] w-full rounded-none" />}>
                <LazyTrackingMapPanel
                  rider={riderMarker}
                  restaurant={restaurantMarker}
                  destination={destinationMarker}
                  className="h-[440px] w-full"
                />
              </Suspense>
              {!hasAnyCoordinates && (
                <div className="pointer-events-none absolute inset-x-4 bottom-8 z-[400] flex justify-center">
                  <div className="rounded-[10px] border border-border bg-surface-elevated/95 px-3.5 py-2 text-[12px] text-ink-secondary backdrop-blur popover-shadow">
                    No coordinates received yet. Markers appear only when the backend sends real latitude/longitude values.
                  </div>
                </div>
              )}
            </div>
          </Panel>

          {/* Side panel */}
          <div className="xl:col-span-4 flex flex-col gap-4">
            <Panel className="p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[13px] font-semibold text-ink">Order telemetry</h2>
                {status ? (
                  <StatusBadge status={status} />
                ) : (
                  <span className="text-[12px] text-ink-muted">—</span>
                )}
              </div>

              {streamError && (
                <div
                  role="alert"
                  className="rounded-[8px] border border-danger-border bg-danger-bg px-3 py-2 text-[12px] text-danger"
                >
                  {streamError}
                </div>
              )}

              <dl className="grid grid-cols-1 gap-2.5 text-[13px]">
                <div className="flex items-baseline justify-between gap-2 border-b border-border pb-2">
                  <dt className="text-[12px] text-ink-muted">Order ID</dt>
                  <dd className="font-mono text-[12px] text-ink truncate">
                    <Link
                      to={`/orders/${encodeURIComponent(activeOrderId)}`}
                      className="hover:text-accent underline underline-offset-2"
                    >
                      {activeOrderId}
                    </Link>
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-2 border-b border-border pb-2">
                  <dt className="text-[12px] text-ink-muted">Rider ID</dt>
                  <dd className="font-mono text-[12px] text-ink">
                    {riderId ? (
                      <Link
                        to={`/riders?rider=${encodeURIComponent(riderId)}`}
                        className="hover:text-accent underline underline-offset-2"
                      >
                        {riderId}
                      </Link>
                    ) : (
                      '—'
                    )}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-2 border-b border-border pb-2">
                  <dt className="text-[12px] text-ink-muted">Rider coords</dt>
                  <dd className="font-mono text-[12px] tabular-nums text-ink">
                    {riderMarker ? formatCoords(riderMarker.lat, riderMarker.lng) : '—'}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-2 border-b border-border pb-2">
                  <dt className="text-[12px] text-ink-muted">Destination</dt>
                  <dd className="font-mono text-[12px] tabular-nums text-ink">
                    {destinationMarker
                      ? formatCoords(destinationMarker.lat, destinationMarker.lng)
                      : '—'}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-2 border-b border-border pb-2">
                  <dt className="text-[12px] text-ink-muted">ETA</dt>
                  <dd className="font-mono text-[12px] tabular-nums text-ink">
                    {formatEta(etaSeconds)}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <dt className="text-[12px] text-ink-muted">Last update</dt>
                  <dd className="font-mono text-[12px] tabular-nums text-ink">
                    {formatTime(lastUpdateAt)}
                  </dd>
                </div>
              </dl>
            </Panel>

            <Panel className="overflow-hidden">
              <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
                <h2 className="text-[13px] font-semibold text-ink">Stream event log</h2>
                <span className="font-mono text-[11px] text-ink-muted tabular-nums">
                  {events.length} events
                </span>
              </div>
              <div className="max-h-[260px] overflow-y-auto divide-y divide-border">
                {events.length === 0 ? (
                  <p className="p-4 text-[12px] text-ink-secondary">
                    Waiting for events (`snapshot`, `status`, `rider_location`, `eta`)…
                  </p>
                ) : (
                  events.map((evt) => (
                    <div key={evt.id} className="p-3 text-[12px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-medium text-ink">{evt.event}</span>
                        <span className="font-mono text-[11px] text-ink-muted tabular-nums">
                          {formatTime(evt.receivedAt)}
                        </span>
                      </div>
                      <pre className="mt-1 overflow-x-auto font-mono text-[11px] text-ink-secondary whitespace-pre-wrap break-all">
                        {evt.raw}
                      </pre>
                    </div>
                  ))
                )}
              </div>
            </Panel>
          </div>
        </div>
      )}
    </div>
  );
}
