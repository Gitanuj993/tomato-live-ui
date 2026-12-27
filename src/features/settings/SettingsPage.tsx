import {useState} from 'react';
import {Link} from 'react-router-dom';
import {LogOut, Monitor, Moon, ShieldAlert, Sun, Trash2} from 'lucide-react';
import {useApp} from '../../app/AppContext';
import {ConfirmDialog} from '../../components/Overlay';
import {
  Button,
  Field,
  Input,
  PageHeader,
  Panel,
} from '../../components/Primitives';
import {DEFAULT_API_BASE_URL, DISPLAY_API_TARGET, IS_DEV} from '../../lib/env';
import {cn, maskToken} from '../../lib/utils';
import type {ThemeMode} from '../../types/domain';

export function SettingsPage() {
  const {
    settings,
    updateSettings,
    effectiveApiBaseUrl,
    authSession,
    setManualToken,
    logout,
    trackedOrders,
    trackedRiders,
    clearAllTrackedOrders,
    clearAllTrackedRiders,
    pushToast,
  } = useApp();

  const [tokenInput, setTokenInput] = useState('');
  const [baseUrlInput, setBaseUrlInput] = useState(settings.apiBaseUrlOverride);
  const [clearOrdersOpen, setClearOrdersOpen] = useState(false);
  const [clearRidersOpen, setClearRidersOpen] = useState(false);

  const themes: Array<{value: ThemeMode; label: string; icon: React.ComponentType<{className?: string}>}> = [
    {value: 'light', label: 'Light', icon: Sun},
    {value: 'dark', label: 'Dark', icon: Moon},
    {value: 'system', label: 'System', icon: Monitor},
  ];

  return (
    <div className="flex flex-col gap-5 max-w-4xl">
      <PageHeader
        title="Settings"
        description="Manage authentication token, appearance theme, development API overrides, live tracking timings, and optional Demo Mode."
      />

      {/* Account & Bearer Token */}
      <Panel className="p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-[14px] font-semibold text-ink">Authentication & session token</h2>
            <p className="mt-0.5 text-[12px] text-ink-secondary">
              No profile endpoint exists in OpenAPI. Only fields returned by <span className="font-mono">POST /api/auth/login</span> are shown.
            </p>
          </div>
          {!authSession ? (
            <Link
              to="/login"
              className="inline-flex h-8 items-center rounded-[9px] bg-accent-solid px-3 text-[12px] font-medium text-white hover:bg-accent-solid-hover"
            >
              Sign in with email
            </Link>
          ) : (
            <Button size="sm" variant="danger" onClick={() => logout()}>
              <LogOut className="h-3.5 w-3.5" />
              Sign out & clear cache
            </Button>
          )}
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-[10px] border border-border bg-surface/60 p-3 text-[12px]">
          <div>
            <dt className="text-ink-muted">Email</dt>
            <dd className="mt-0.5 font-mono text-ink">{authSession?.email ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-ink-muted">Role</dt>
            <dd className="mt-0.5 font-mono text-ink">{authSession?.role ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-ink-muted">Token</dt>
            <dd className="mt-0.5 font-mono text-ink">
              {authSession ? maskToken(authSession.token) : 'Not set'}
            </dd>
          </div>
        </dl>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setManualToken(tokenInput);
            setTokenInput('');
          }}
          className="flex flex-col sm:flex-row gap-2 sm:items-end"
        >
          <div className="flex-1">
            <Field
              label="Manual bearer token"
              htmlFor="settings-bearer-token"
              hint="Paste a JWT from login or /api/eval/actors. Stored in memory + sessionStorage only (never localStorage)."
            >
              <Input
                id="settings-bearer-token"
                type="password"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder="Paste bearer token..."
                className="font-mono text-[12px]"
              />
            </Field>
          </div>
          <Button type="submit" variant="secondary" disabled={!tokenInput.trim()} className="sm:mb-[22px]">
            Save token
          </Button>
        </form>

        <div className="flex items-start gap-2.5 rounded-[10px] border border-border bg-surface p-3 text-[12px] text-ink-secondary">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
          <p>
            <strong>XSS trade-off:</strong> OpenAPI v0.1.0 uses <span className="font-mono">HTTPBearer</span> without an <span className="font-mono">httpOnly</span> cookie flow. Tokens persist in <span className="font-mono">sessionStorage</span> for reload convenience within the current tab and are cleared on logout or <span className="font-mono">401</span>.
          </p>
        </div>
      </Panel>

      {/* Theme */}
      <Panel className="p-5 flex flex-col gap-3">
        <div>
          <h2 className="text-[14px] font-semibold text-ink">Appearance</h2>
          <p className="mt-0.5 text-[12px] text-ink-secondary">
            Choose light (default), designed dark palette, or follow system preference.
          </p>
        </div>
        <div className="inline-flex w-fit items-center gap-1 rounded-[10px] border border-border bg-surface p-1">
          {themes.map(({value, label, icon: Icon}) => {
            const active = settings.theme === value;
            return (
              <button
                key={value}
                type="button"
                aria-pressed={active}
                onClick={() => updateSettings({theme: value})}
                className={cn(
                  'inline-flex h-8 items-center gap-1.5 rounded-[7px] px-3 text-[12px] font-medium transition-colors',
                  active
                    ? 'bg-surface-elevated text-ink border border-border'
                    : 'text-ink-secondary hover:text-ink border border-transparent',
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            );
          })}
        </div>
      </Panel>

      {/* Demo Mode */}
      <Panel className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="max-w-xl">
          <h2 className="text-[14px] font-semibold text-ink">Demo mode</h2>
          <p className="mt-0.5 text-[12px] text-ink-secondary">
            Off by default. When enabled, Tomato Live switches to isolated read-only fixtures, displays a persistent <span className="font-mono">DEMO DATA</span> banner, and blocks all write requests. It never activates automatically when a live request fails.
          </p>
        </div>
        <Button
          variant={settings.demoMode ? 'danger' : 'secondary'}
          onClick={() => {
            const next = !settings.demoMode;
            updateSettings({demoMode: next});
            pushToast({
              tone: next ? 'warning' : 'info',
              title: next ? 'Demo Mode enabled' : 'Demo Mode disabled',
              description: next
                ? 'Showing isolated read-only fixtures. Writes are blocked.'
                : 'Returned to live API repositories.',
            });
          }}
        >
          {settings.demoMode ? 'Disable Demo Mode' : 'Enable Demo Mode'}
        </Button>
      </Panel>

      {/* API Base URL & Tracking Config */}
      <Panel className="p-5 flex flex-col gap-4">
        <div>
          <h2 className="text-[14px] font-semibold text-ink">API & tracking configuration</h2>
          <p className="mt-0.5 text-[12px] text-ink-secondary">
            Effective target:{' '}
            <span className="font-mono text-ink">
              {effectiveApiBaseUrl || `${DISPLAY_API_TARGET} (via Vite dev proxy)`}
            </span>
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateSettings({apiBaseUrlOverride: baseUrlInput.trim()});
            pushToast({
              tone: 'success',
              title: 'API base URL updated',
              description: baseUrlInput.trim() || `Reverted to default (${DEFAULT_API_BASE_URL || 'dev proxy'}).`,
            });
          }}
          className="flex flex-col sm:flex-row gap-2 sm:items-end"
        >
          <div className="flex-1">
            <Field
              label="API base URL override (development only)"
              htmlFor="settings-api-base"
              hint={
                IS_DEV
                  ? 'Leave empty to use VITE_API_BASE_URL or the Vite dev proxy.'
                  : 'Overrides are disabled in production builds.'
              }
            >
              <Input
                id="settings-api-base"
                disabled={!IS_DEV}
                value={baseUrlInput}
                onChange={(e) => setBaseUrlInput(e.target.value)}
                placeholder="http://127.0.0.1:8000"
                className="font-mono text-[12px]"
              />
            </Field>
          </div>
          <Button type="submit" variant="secondary" disabled={!IS_DEV} className="sm:mb-[22px]">
            Apply
          </Button>
        </form>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-border">
          <Field
            label="SSE stale threshold (seconds)"
            htmlFor="settings-stale-sec"
            hint="Marks Live Tracking as Stale after this idle gap."
          >
            <Input
              id="settings-stale-sec"
              type="number"
              min={5}
              max={120}
              value={Math.round(settings.trackingStaleMs / 1000)}
              onChange={(e) => {
                const s = Math.max(5, Number(e.target.value) || 15);
                updateSettings({trackingStaleMs: s * 1000});
              }}
              className="font-mono tabular-nums"
            />
          </Field>
          <Field
            label="Polling fallback interval (seconds)"
            htmlFor="settings-poll-sec"
            hint="Used only when SSE fallback polling is checked."
          >
            <Input
              id="settings-poll-sec"
              type="number"
              min={2}
              max={60}
              value={Math.round(settings.pollingFallbackMs / 1000)}
              onChange={(e) => {
                const s = Math.max(2, Number(e.target.value) || 5);
                updateSettings({pollingFallbackMs: s * 1000});
              }}
              className="font-mono tabular-nums"
            />
          </Field>
        </div>
      </Panel>

      {/* Local Registry Cleanup */}
      <Panel className="p-5 flex flex-col gap-3">
        <div>
          <h2 className="text-[14px] font-semibold text-ink">Browser-local tracked registry</h2>
          <p className="mt-0.5 text-[12px] text-ink-secondary">
            Clears only the local list of tracked IDs in this browser. Does not affect the backend.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            disabled={settings.demoMode || trackedOrders.length === 0}
            onClick={() => setClearOrdersOpen(true)}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear tracked orders ({trackedOrders.length})
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={settings.demoMode || trackedRiders.length === 0}
            onClick={() => setClearRidersOpen(true)}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear tracked riders ({trackedRiders.length})
          </Button>
        </div>
      </Panel>

      <ConfirmDialog
        open={clearOrdersOpen}
        onClose={() => setClearOrdersOpen(false)}
        onConfirm={() => {
          clearAllTrackedOrders();
          setClearOrdersOpen(false);
          pushToast({tone: 'info', title: 'Tracked orders cleared'});
        }}
        tone="danger"
        title="Clear tracked orders?"
        confirmLabel="Clear orders"
        description="This removes all tracked Order IDs and local creation metadata from this browser. Backend records are untouched."
      />

      <ConfirmDialog
        open={clearRidersOpen}
        onClose={() => setClearRidersOpen(false)}
        onConfirm={() => {
          clearAllTrackedRiders();
          setClearRidersOpen(false);
          pushToast({tone: 'info', title: 'Tracked riders cleared'});
        }}
        tone="danger"
        title="Clear tracked riders?"
        confirmLabel="Clear riders"
        description="This removes all tracked Rider IDs from this browser. Backend records are untouched."
      />
    </div>
  );
}
