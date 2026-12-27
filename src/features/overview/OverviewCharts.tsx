import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {ORDER_STATUSES} from '../../lib/status';
import type {TrackedOrderEntry} from '../../types/domain';

const STATUS_BAR_COLORS: Record<string, string> = {
  PLACED: '#848B94',
  ACCEPTED: '#305C8A',
  READY: '#9A6700',
  PICKED_UP: '#3D74AD',
  DELIVERED: '#2A7E51',
  CANCELLED: '#CE2C31',
};

export default function OverviewCharts({orders}: {orders: TrackedOrderEntry[]}) {
  const statusCounts = ORDER_STATUSES.map((status) => ({
    status,
    count: orders.filter((o) => o.lastSnapshot?.status === status).length,
  }));

  // Group tracked orders by hour bucket based on local creation or lookup time
  const hourMap = new Map<string, number>();
  for (const order of orders) {
    const ts = order.localCreationMeta?.created_at ?? order.addedAt;
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) continue;
    const label = `${String(d.getHours()).padStart(2, '0')}:00`;
    hourMap.set(label, (hourMap.get(label) ?? 0) + 1);
  }
  const activityData = Array.from(hourMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([hour, count]) => ({hour, count}));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <div className="lg:col-span-7 rounded-[12px] border border-border bg-surface-elevated p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
          <h2 className="text-[13px] font-semibold text-ink">Tracked order activity</h2>
          <span className="text-[11px] text-ink-muted">Grouped by browser-recorded timestamp</span>
        </div>
        {activityData.length === 0 ? (
          <div className="flex h-[220px] items-center justify-center text-[13px] text-ink-secondary">
            No tracked order timestamps available yet.
          </div>
        ) : (
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={activityData} margin={{top: 8, right: 8, left: -20, bottom: 0}}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                <XAxis
                  dataKey="hour"
                  tick={{fill: 'var(--text-secondary)', fontSize: 11}}
                  axisLine={{stroke: 'var(--border)'}}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{fill: 'var(--text-secondary)', fontSize: 11}}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{fill: 'var(--surface)'}}
                  contentStyle={{
                    backgroundColor: 'var(--surface-elevated)',
                    borderColor: 'var(--border)',
                    borderRadius: 10,
                    fontSize: 12,
                    color: 'var(--text-primary)',
                  }}
                />
                <Bar dataKey="count" name="Orders" fill="#CE2C31" radius={[4, 4, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div className="lg:col-span-5 rounded-[12px] border border-border bg-surface-elevated p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
          <h2 className="text-[13px] font-semibold text-ink">Status distribution</h2>
          <span className="text-[11px] text-ink-muted">6 OpenAPI OrderStatus states</span>
        </div>
        <div className="h-[220px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={statusCounts}
              layout="vertical"
              margin={{top: 4, right: 16, left: 12, bottom: 0}}
            >
              <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--border)" />
              <XAxis
                type="number"
                allowDecimals={false}
                tick={{fill: 'var(--text-secondary)', fontSize: 11}}
                axisLine={{stroke: 'var(--border)'}}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="status"
                width={82}
                tick={{fill: 'var(--text-secondary)', fontSize: 11, fontFamily: 'JetBrains Mono, monospace'}}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{fill: 'var(--surface)'}}
                contentStyle={{
                  backgroundColor: 'var(--surface-elevated)',
                  borderColor: 'var(--border)',
                  borderRadius: 10,
                  fontSize: 12,
                  color: 'var(--text-primary)',
                }}
              />
              <Bar dataKey="count" name="Orders" radius={[0, 4, 4, 0]} maxBarSize={18}>
                {statusCounts.map((entry) => (
                  <Cell key={entry.status} fill={STATUS_BAR_COLORS[entry.status] ?? '#848B94'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
