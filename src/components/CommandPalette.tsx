import {useEffect, useMemo, useRef, useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {
  Activity,
  Bike,
  CreditCard,
  LayoutDashboard,
  MapPin,
  MessageSquare,
  Package,
  Search,
  Settings,
  CornerDownLeft,
  X,
} from 'lucide-react';
import {useApp} from '../app/AppContext';
import {cn} from '../lib/utils';

interface CommandItem {
  id: string;
  group: string;
  label: string;
  subtitle?: string;
  icon: React.ComponentType<{className?: string}>;
  action: () => void;
}

export function CommandPalette({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const {trackedOrders, trackedRiders, recordOrder, recordRider} = useApp();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIndex(0);
    const id = window.setTimeout(() => inputRef.current?.focus(), 0);
    return () => window.clearTimeout(id);
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const trimmed = query.trim();
    const q = trimmed.toLowerCase();

    const pages: CommandItem[] = [
      {id: 'nav-overview', group: 'Pages', label: 'Overview', icon: LayoutDashboard, action: () => navigate('/')},
      {id: 'nav-orders', group: 'Pages', label: 'Orders', icon: Package, action: () => navigate('/orders')},
      {id: 'nav-tracking', group: 'Pages', label: 'Live Tracking', icon: MapPin, action: () => navigate('/tracking')},
      {id: 'nav-riders', group: 'Pages', label: 'Riders', icon: Bike, action: () => navigate('/riders')},
      {id: 'nav-payments', group: 'Pages', label: 'Payments', icon: CreditCard, action: () => navigate('/payments')},
      {id: 'nav-support', group: 'Pages', label: 'Customer Support', icon: MessageSquare, action: () => navigate('/support')},
      {id: 'nav-system', group: 'Pages', label: 'API & System Health', icon: Activity, action: () => navigate('/system')},
      {id: 'nav-settings', group: 'Pages', label: 'Settings', icon: Settings, action: () => navigate('/settings')},
    ].filter((item) => !q || item.label.toLowerCase().includes(q));

    const orderItems: CommandItem[] = trackedOrders
      .filter((o) => !q || o.id.toLowerCase().includes(q))
      .slice(0, 6)
      .map((o) => ({
        id: `order-${o.id}`,
        group: 'Tracked Orders',
        label: o.id,
        subtitle: o.lastSnapshot?.status ?? 'Not yet fetched',
        icon: Package,
        action: () => navigate(`/orders/${encodeURIComponent(o.id)}`),
      }));

    const riderItems: CommandItem[] = trackedRiders
      .filter((r) => !q || r.id.toLowerCase().includes(q))
      .slice(0, 6)
      .map((r) => ({
        id: `rider-${r.id}`,
        group: 'Tracked Riders',
        label: r.id,
        subtitle: r.lastKnownLocation ? 'Location recorded' : 'No location recorded',
        icon: Bike,
        action: () => navigate(`/riders?rider=${encodeURIComponent(r.id)}`),
      }));

    const directLookup: CommandItem[] = trimmed
      ? [
          {
            id: `open-order-${trimmed}`,
            group: 'Direct lookup',
            label: `Open order "${trimmed}"`,
            subtitle: 'Look up via GET /api/orders/{order_id}',
            icon: Package,
            action: () => {
              recordOrder({id: trimmed, source: 'lookup'});
              navigate(`/orders/${encodeURIComponent(trimmed)}`);
            },
          },
          {
            id: `track-order-${trimmed}`,
            group: 'Direct lookup',
            label: `Track order "${trimmed}"`,
            subtitle: 'Open SSE stream on Live Tracking',
            icon: MapPin,
            action: () => {
              recordOrder({id: trimmed, source: 'lookup'});
              navigate(`/tracking?order=${encodeURIComponent(trimmed)}`);
            },
          },
          {
            id: `open-rider-${trimmed}`,
            group: 'Direct lookup',
            label: `Inspect rider "${trimmed}"`,
            subtitle: 'List offers via GET /api/riders/{rider_id}/offers',
            icon: Bike,
            action: () => {
              recordRider({id: trimmed, source: 'manual'});
              navigate(`/riders?rider=${encodeURIComponent(trimmed)}`);
            },
          },
        ]
      : [];

    return [...pages, ...orderItems, ...riderItems, ...directLookup];
  }, [navigate, query, recordOrder, recordRider, trackedOrders, trackedRiders]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!open) return null;

  const runItem = (item: CommandItem | undefined) => {
    if (!item) return;
    item.action();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[75] flex items-start justify-center pt-[12vh] px-4">
      <div className="fixed inset-0 bg-black/40 backdrop-blur-[1px]" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        className="relative z-10 w-full max-w-lg overflow-hidden rounded-[14px] border border-border bg-surface-elevated overlay-shadow"
      >
        <div className="flex items-center gap-2 border-b border-border px-3.5 py-2.5">
          <Search className="h-4 w-4 text-ink-muted shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                onClose();
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIndex((prev) => Math.min(prev + 1, Math.max(items.length - 1, 0)));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIndex((prev) => Math.max(prev - 1, 0));
              } else if (e.key === 'Enter') {
                e.preventDefault();
                runItem(items[activeIndex]);
              }
            }}
            placeholder="Jump to a page, order ID, or rider ID..."
            className="h-7 flex-1 bg-transparent text-[13px] text-ink placeholder:text-ink-muted focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="rounded-md p-1 text-ink-secondary hover:bg-surface hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[340px] overflow-y-auto p-1.5">
          {items.length === 0 ? (
            <p className="px-3 py-6 text-center text-[13px] text-ink-secondary">
              No matching pages or tracked records.
            </p>
          ) : (
            items.map((item, idx) => {
              const Icon = item.icon;
              const prevGroup = idx > 0 ? items[idx - 1].group : null;
              const showGroup = item.group !== prevGroup;
              const active = idx === activeIndex;
              return (
                <div key={item.id}>
                  {showGroup && (
                    <div className="px-2.5 pt-2 pb-1 text-[11px] font-medium text-ink-muted">
                      {item.group}
                    </div>
                  )}
                  <button
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => runItem(item)}
                    className={cn(
                      'flex w-full items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-left transition-colors',
                      active ? 'bg-surface text-ink' : 'text-ink-secondary hover:bg-surface/60',
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <p className={cn('truncate text-[13px] font-medium', item.group !== 'Pages' && 'font-mono')}>
                        {item.label}
                      </p>
                      {item.subtitle && (
                        <p className="truncate text-[11px] text-ink-muted">{item.subtitle}</p>
                      )}
                    </div>
                    {active && <CornerDownLeft className="h-3.5 w-3.5 text-ink-muted shrink-0" aria-hidden="true" />}
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-border bg-surface/60 px-3.5 py-2 text-[11px] text-ink-muted">
          <span>Use arrow keys to navigate, Enter to select</span>
          <span className="font-mono">Esc</span>
        </div>
      </div>
    </div>
  );
}
