import {useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {
  ChevronDown,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  Lock,
  Play,
  RefreshCw,
} from 'lucide-react';
import {useApp} from '../../app/AppContext';
import {CodePreview} from '../../components/CodePreview';
import {ConfirmDialog} from '../../components/Overlay';
import {
  Button,
  Field,
  Input,
  PageHeader,
  Panel,
  Skeleton,
  Textarea,
} from '../../components/Primitives';
import {MethodBadge} from '../../components/StatusBadge';
import {IS_DEV} from '../../lib/env';
import {buildCurlCommand, formatTime, maskToken} from '../../lib/utils';
import {apiClient} from '../../services/apiClient';
import {isApiError} from '../../services/errors';
import type {ActorsResponse} from '../../types/domain';

interface EndpointSpec {
  id: string;
  tag: string;
  method: 'GET' | 'POST';
  path: string;
  summary: string;
  description: string;
  authRequired: boolean;
  isWrite: boolean;
  pathParams?: string[];
  headerParams?: Array<{name: string; required: boolean; defaultValue?: string}>;
  defaultBody?: unknown;
}

const ENDPOINTS_CATALOG: EndpointSpec[] = [
  {id: 'home', tag: 'meta', method: 'GET', path: '/', summary: 'Home', description: 'Root service metadata.', authRequired: false, isWrite: false},
  {id: 'health', tag: 'meta', method: 'GET', path: '/health', summary: 'Health', description: 'Liveness probe endpoint.', authRequired: false, isWrite: false},
  {id: 'ready', tag: 'meta', method: 'GET', path: '/ready', summary: 'Ready', description: 'Readiness probe endpoint.', authRequired: false, isWrite: false},
  {
    id: 'login',
    tag: 'auth',
    method: 'POST',
    path: '/api/auth/login',
    summary: 'Login',
    description: 'Authenticates and returns TokenResponse { access_token, token_type, role }.',
    authRequired: false,
    isWrite: true,
    defaultBody: {email: '', password: ''},
  },
  {
    id: 'create_order',
    tag: 'orders',
    method: 'POST',
    path: '/api/orders',
    summary: 'Create Order',
    description: 'Creates an order (201). Requires HTTPBearer and Idempotency-Key header.',
    authRequired: true,
    isWrite: true,
    headerParams: [{name: 'Idempotency-Key', required: true, defaultValue: ''}],
    defaultBody: {
      restaurant_id: 'rest_01',
      items: [{name: 'Tomato Soup', quantity: 1, unit_price: 9.5}],
      delivery_lat: 37.7749,
      delivery_lng: -122.4194,
    },
  },
  {
    id: 'get_order',
    tag: 'orders',
    method: 'GET',
    path: '/api/orders/{order_id}',
    summary: 'Get Order',
    description: 'Returns OrderResponse { id, status, total, rider_id?, eta_seconds? }.',
    authRequired: true,
    isWrite: false,
    pathParams: ['order_id'],
  },
  {
    id: 'update_order_status',
    tag: 'orders',
    method: 'POST',
    path: '/api/orders/{order_id}/status',
    summary: 'Update Order Status',
    description: 'Transitions order to one of the 6 OrderStatus enum values.',
    authRequired: true,
    isWrite: true,
    pathParams: ['order_id'],
    defaultBody: {status: 'ACCEPTED'},
  },
  {
    id: 'track_order',
    tag: 'tracking',
    method: 'GET',
    path: '/api/orders/{order_id}/track',
    summary: 'Track Order',
    description: 'Server-Sent Events stream (snapshot, status, rider_location, eta). Use Live Tracking page for streaming.',
    authRequired: false,
    isWrite: false,
    pathParams: ['order_id'],
  },
  {
    id: 'post_location',
    tag: 'riders',
    method: 'POST',
    path: '/api/riders/{rider_id}/location',
    summary: 'Post Location',
    description: 'Records rider coordinates (204 No Content).',
    authRequired: false,
    isWrite: true,
    pathParams: ['rider_id'],
    defaultBody: {lat: 37.7749, lng: -122.4194},
  },
  {
    id: 'list_offers',
    tag: 'riders',
    method: 'GET',
    path: '/api/riders/{rider_id}/offers',
    summary: 'List Offers',
    description: 'Lists OffersResponse { offers: [{ offer_id, order_id }] }.',
    authRequired: false,
    isWrite: false,
    pathParams: ['rider_id'],
  },
  {
    id: 'accept_offer',
    tag: 'riders',
    method: 'POST',
    path: '/api/riders/{rider_id}/offers/{offer_id}/accept',
    summary: 'Accept Offer',
    description: 'Accepts an offer and returns AcceptResponse.',
    authRequired: false,
    isWrite: true,
    pathParams: ['rider_id', 'offer_id'],
  },
  {
    id: 'payment_webhook',
    tag: 'payments',
    method: 'POST',
    path: '/api/payments/webhook',
    summary: 'Payment Webhook',
    description: 'Receives payment.succeeded webhook event with X-Signature header.',
    authRequired: false,
    isWrite: true,
    headerParams: [{name: 'X-Signature', required: true, defaultValue: ''}],
    defaultBody: {
      id: 'evt_test_001',
      type: 'payment.succeeded',
      data: {order_id: 'ord_001', amount: 25.0},
    },
  },
  {
    id: 'support_ask',
    tag: 'support',
    method: 'POST',
    path: '/api/support/ask',
    summary: 'Ask',
    description: 'Queries support endpoint (question 1..500, optional order_id).',
    authRequired: false,
    isWrite: true,
    defaultBody: {question: 'Why is this order delayed?', order_id: null},
  },
  {
    id: 'eval_actors',
    tag: 'eval',
    method: 'POST',
    path: '/api/eval/actors',
    summary: 'Create Actors',
    description: 'Enabled only when EVAL_ENABLED=true. Creates test riders, restaurants, customers and returns JWT tokens.',
    authRequired: false,
    isWrite: true,
    defaultBody: {
      riders: 1,
      restaurants: 1,
      customers: 1,
      near: {lat: 37.7749, lng: -122.4194},
      rider_capacity: 2,
    },
  },
];

function EndpointCard({spec}: {spec: EndpointSpec}) {
  const {settings, authSession, setManualToken, recordRider, pushToast} = useApp();
  const [expanded, setExpanded] = useState(false);
  const [pathValues, setPathValues] = useState<Record<string, string>>({});
  const [headerValues, setHeaderValues] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const h of spec.headerParams ?? []) initial[h.name] = h.defaultValue ?? '';
    return initial;
  });
  const [bodyText, setBodyText] = useState(() =>
    spec.defaultBody !== undefined ? JSON.stringify(spec.defaultBody, null, 2) : '',
  );
  const [bodyError, setBodyError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [running, setRunning] = useState(false);
  const [response, setResponse] = useState<{
    status: number | null;
    latencyMs: number | null;
    headers: Record<string, string>;
    body: unknown;
    error?: string;
  } | null>(null);
  const [revealedTokens, setRevealedTokens] = useState<Record<string, boolean>>({});

  const writeDisabled = spec.isWrite && (!IS_DEV || settings.demoMode);

  const resolvedPath = () => {
    let p = spec.path;
    for (const param of spec.pathParams ?? []) {
      p = p.replace(`{${param}}`, encodeURIComponent((pathValues[param] ?? '').trim() || param));
    }
    return p;
  };

  const buildHeaders = () => {
    const h: Record<string, string> = {};
    if (authSession?.token) {
      h['Authorization'] = `Bearer ${authSession.token}`;
    }
    for (const hp of spec.headerParams ?? []) {
      const v = (headerValues[hp.name] ?? '').trim();
      if (v) h[hp.name] = v;
    }
    return h;
  };

  const parseBody = (): {ok: true; value: unknown} | {ok: false} => {
    if (spec.defaultBody === undefined) return {ok: true, value: undefined};
    try {
      const parsed = JSON.parse(bodyText || '{}');
      setBodyError(null);
      return {ok: true, value: parsed};
    } catch (err) {
      setBodyError(err instanceof Error ? err.message : 'Invalid JSON.');
      return {ok: false};
    }
  };

  const execute = async () => {
    const parsed = parseBody();
    if (!parsed.ok) return;
    setRunning(true);
    setConfirmOpen(false);
    try {
      const targetPath = resolvedPath();
      const requestPath =
        targetPath === '/' && !/^https?:\/\//i.test(apiClient.resolveUrl('/'))
          ? '/__api_root'
          : targetPath;
      const res = await apiClient.rawRequest(requestPath, {
        method: spec.method,
        headers: Object.fromEntries(
          (spec.headerParams ?? [])
            .map((h) => [h.name, (headerValues[h.name] ?? '').trim()])
            .filter(([, v]) => Boolean(v)),
        ),
        body: parsed.value,
        includeAuth: true,
        skipUnauthorizedHandler: spec.id === 'login',
        isWrite: spec.isWrite,
      });
      setResponse({
        status: res.status,
        latencyMs: res.latencyMs,
        headers: res.headers,
        body: res.data,
      });
    } catch (err) {
      setResponse({
        status: isApiError(err) ? err.status : null,
        latencyMs: null,
        headers: {},
        body: isApiError(err) ? err.detail ?? err.message : null,
        error: err instanceof Error ? err.message : 'Request failed.',
      });
    } finally {
      setRunning(false);
    }
  };

  const handleRunClick = () => {
    if (writeDisabled) return;
    const parsed = parseBody();
    if (!parsed.ok) return;
    if (spec.isWrite) setConfirmOpen(true);
    else void execute();
  };

  const curlCommand = buildCurlCommand({
    method: spec.method,
    url: apiClient.resolveUrl(resolvedPath()),
    headers: buildHeaders(),
    body: (() => {
      if (spec.defaultBody === undefined) return undefined;
      try {
        return JSON.parse(bodyText);
      } catch {
        return bodyText;
      }
    })(),
    maskAuth: true,
  });

  const actorsResponse =
    spec.id === 'eval_actors' && response?.status === 200 && response.body
      ? (response.body as ActorsResponse)
      : null;

  return (
    <div className="rounded-[12px] border border-border bg-surface-elevated overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((e) => !e)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-surface/60 transition-colors"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          {expanded ? (
            <ChevronDown className="h-4 w-4 text-ink-muted shrink-0" />
          ) : (
            <ChevronRight className="h-4 w-4 text-ink-muted shrink-0" />
          )}
          <MethodBadge method={spec.method} />
          <span className="truncate font-mono text-[13px] font-medium text-ink">
            {spec.path}
          </span>
          {spec.authRequired && (
            <span
              title="OpenAPI security: HTTPBearer"
              className="hidden sm:inline-flex items-center gap-1 text-[11px] text-ink-muted"
            >
              <Lock className="h-3 w-3" />
              Bearer
            </span>
          )}
        </div>
        <span className="hidden md:inline text-[12px] text-ink-secondary shrink-0">
          {spec.summary}
        </span>
      </button>

      {expanded && (
        <div className="border-t border-border p-4 flex flex-col gap-4 bg-surface/30">
          <p className="text-[12px] text-ink-secondary">{spec.description}</p>

          {(spec.pathParams ?? []).length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(spec.pathParams ?? []).map((param) => (
                <Field key={param} label={`Path: ${param}`} required>
                  <Input
                    value={pathValues[param] ?? ''}
                    onChange={(e) => setPathValues((prev) => ({...prev, [param]: e.target.value}))}
                    placeholder={param}
                    className="font-mono text-[12px]"
                  />
                </Field>
              ))}
            </div>
          )}

          {(spec.headerParams ?? []).length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(spec.headerParams ?? []).map((hp) => (
                <Field key={hp.name} label={`Header: ${hp.name}`} required={hp.required}>
                  <Input
                    value={headerValues[hp.name] ?? ''}
                    onChange={(e) =>
                      setHeaderValues((prev) => ({...prev, [hp.name]: e.target.value}))
                    }
                    placeholder={hp.name}
                    className="font-mono text-[12px]"
                  />
                </Field>
              ))}
            </div>
          )}

          {spec.defaultBody !== undefined && (
            <Field label="Request JSON body" error={bodyError ?? undefined}>
              <Textarea
                rows={6}
                value={bodyText}
                onChange={(e) => {
                  setBodyText(e.target.value);
                  setBodyError(null);
                }}
                className="font-mono text-[12px] leading-5"
              />
            </Field>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant={spec.isWrite ? 'primary' : 'secondary'}
              size="sm"
              loading={running}
              disabled={writeDisabled}
              onClick={handleRunClick}
            >
              <Play className="h-3.5 w-3.5" />
              {spec.isWrite && !IS_DEV
                ? 'Disabled in production'
                : spec.isWrite && settings.demoMode
                  ? 'Disabled in demo mode'
                  : 'Send request'}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(curlCommand);
                  pushToast({tone: 'info', title: 'Copied cURL', description: 'Bearer token is masked.'});
                } catch {
                  // Ignore clipboard restrictions.
                }
              }}
            >
              <Copy className="h-3.5 w-3.5" />
              Copy as cURL
            </Button>
          </div>

          <CodePreview title="cURL (token masked)" value={curlCommand} language="bash" maxHeight="max-h-36" />

          {response && (
            <div className="flex flex-col gap-3 border-t border-border pt-3">
              <div className="flex flex-wrap items-center gap-3 text-[12px]">
                <span className="font-mono font-semibold text-ink">
                  Status: {response.status ?? 'ERR'}
                </span>
                <span className="font-mono text-ink-muted tabular-nums">
                  {response.latencyMs !== null ? `${response.latencyMs}ms` : '—'}
                </span>
                {response.error && <span className="text-danger">{response.error}</span>}
              </div>

              {actorsResponse && (
                <div className="rounded-[10px] border border-border bg-surface-elevated p-3 flex flex-col gap-3">
                  <p className="text-[12px] font-semibold text-ink">
                    Generated actors (tokens masked by default)
                  </p>
                  {(['riders', 'restaurants', 'customers'] as const).map((group) => (
                    <div key={group} className="flex flex-col gap-1.5">
                      <span className="text-[11px] font-medium text-ink-muted capitalize">
                        {group} ({actorsResponse[group].length})
                      </span>
                      {actorsResponse[group].map((actor) => {
                        const isRevealed = Boolean(revealedTokens[actor.id]);
                        return (
                          <div
                            key={actor.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-border bg-surface/60 px-2.5 py-1.5 text-[12px]"
                          >
                            <div className="flex flex-col min-w-0">
                              <span className="font-mono font-medium text-ink">{actor.id}</span>
                              <span className="font-mono text-[11px] text-ink-secondary truncate max-w-[260px]">
                                {isRevealed ? actor.token : maskToken(actor.token)}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  setRevealedTokens((prev) => ({
                                    ...prev,
                                    [actor.id]: !prev[actor.id],
                                  }))
                                }
                                aria-label="Toggle token visibility"
                                className="rounded p-1 text-ink-secondary hover:bg-surface-hover hover:text-ink"
                              >
                                {isRevealed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                              </button>
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => setManualToken(actor.token)}
                              >
                                Use token
                              </Button>
                              {group === 'riders' && (
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={() => {
                                    recordRider({id: actor.id, source: 'eval'});
                                    pushToast({tone: 'success', title: 'Rider tracked', description: actor.id});
                                  }}
                                >
                                  Track rider
                                </Button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              )}

              {Object.keys(response.headers).length > 0 && (
                <CodePreview title="Response headers" value={response.headers} maxHeight="max-h-36" />
              )}
              <CodePreview title="Response body" value={response.body} maxHeight="max-h-64" />
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={execute}
        loading={running}
        title="Confirm write request"
        confirmLabel="Execute request"
        description={
          <>
            Send <strong className="font-mono text-ink">{spec.method} {resolvedPath()}</strong> against the active backend? Write requests are never retried automatically.
          </>
        }
      />
    </div>
  );
}

export function SystemPage() {
  const {repos, settings, effectiveApiBaseUrl} = useApp();

  const healthQuery = useQuery({
    queryKey: ['system-health-checks', settings.demoMode, effectiveApiBaseUrl],
    queryFn: async ({signal}) => {
      const [home, health, ready] = await Promise.all([
        repos.system.checkHealth('/', signal),
        repos.system.checkHealth('/health', signal),
        repos.system.checkHealth('/ready', signal),
      ]);
      return [home, health, ready];
    },
    retry: false,
  });

  const tags = ['meta', 'auth', 'orders', 'tracking', 'riders', 'payments', 'support', 'eval'];

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="API & System Health"
        meta={`OpenAPI v0.1.0 · 14 endpoints · ${IS_DEV ? 'Dev writes enabled' : 'Writes disabled in production'}`}
        description="Live readiness checks for /, /health, and /ready plus an interactive explorer covering every endpoint defined in openapi.json."
        actions={
          <Button
            size="sm"
            variant="secondary"
            loading={healthQuery.isFetching}
            onClick={() => healthQuery.refetch()}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Re-check probes
          </Button>
        }
      />

      {/* Health Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {healthQuery.isLoading ? (
          <>
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-32 w-full" />
          </>
        ) : (
          (healthQuery.data ?? []).map((item) => (
            <Panel key={item.endpoint} className="p-4 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[13px] font-semibold text-ink">
                  GET {item.endpoint}
                </span>
                <span
                  className={
                    item.ok
                      ? 'text-[12px] font-medium text-success'
                      : 'text-[12px] font-medium text-danger'
                  }
                >
                  {item.ok ? 'Healthy' : 'Unavailable'}
                </span>
              </div>
              <dl className="grid grid-cols-3 gap-2 text-[12px] pt-1 border-t border-border">
                <div>
                  <dt className="text-[11px] text-ink-muted">Status</dt>
                  <dd className="font-mono tabular-nums text-ink">{item.status ?? '—'}</dd>
                </div>
                <div>
                  <dt className="text-[11px] text-ink-muted">Latency</dt>
                  <dd className="font-mono tabular-nums text-ink">
                    {item.latencyMs !== null ? `${item.latencyMs}ms` : '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-ink-muted">Checked</dt>
                  <dd className="font-mono tabular-nums text-ink">{formatTime(item.checkedAt)}</dd>
                </div>
              </dl>
              {item.error && <p className="text-[11px] text-danger">{item.error}</p>}
            </Panel>
          ))
        )}
      </div>

      {/* Endpoint Explorer */}
      <div className="flex flex-col gap-6">
        {tags.map((tag) => {
          const group = ENDPOINTS_CATALOG.filter((e) => e.tag === tag);
          return (
            <section key={tag} className="flex flex-col gap-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="text-[14px] font-semibold text-ink capitalize">{tag}</h2>
                <span className="text-[11px] text-ink-muted tabular-nums">
                  {group.length} {group.length === 1 ? 'endpoint' : 'endpoints'}
                </span>
              </div>
              <div className="flex flex-col gap-2">
                {group.map((spec) => (
                  <EndpointCard key={spec.id} spec={spec} />
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
