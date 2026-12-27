import {useMemo, useState} from 'react';
import {Link, useNavigate, useSearchParams} from 'react-router-dom';
import {flexRender} from '@tanstack/react-table';
import {
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useLegacyTable,
  type LegacyColumnDef,
} from '@tanstack/react-table/legacy';
type SortingState = Array<{id: string; desc: boolean}>;
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  MapPin,
  Package,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {useApp} from '../../app/AppContext';
import {Drawer} from '../../components/Overlay';
import {
  Button,
  EmptyState,
  Input,
  PageHeader,
  Panel,
  Select,
} from '../../components/Primitives';
import {StatusBadge} from '../../components/StatusBadge';
import {ORDER_STATUSES} from '../../lib/status';
import {formatAmount, formatDateTime, formatEta} from '../../lib/utils';
import type {TrackedOrderEntry} from '../../types/domain';
import {CreateOrderDialog} from './CreateOrderDialog';
import {OrderDetailView} from './OrderDetailView';

export function OrdersPage() {
  const {trackedOrders, recordOrder, forgetOrder, repos, settings, pushToast} = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [createOpen, setCreateOpen] = useState(false);
  const [lookupId, setLookupId] = useState('');
  const [lookingUp, setLookingUp] = useState(false);

  const searchQuery = searchParams.get('q') ?? '';
  const statusFilter = searchParams.get('status') ?? 'ALL';
  const selectedOrderId = searchParams.get('selected');
  const sortField = searchParams.get('sort') ?? 'addedAt';
  const sortDir = searchParams.get('dir') === 'asc' ? 'asc' : 'desc';
  const pageIndex = Math.max(0, Number(searchParams.get('page') ?? 0) || 0);

  const updateParam = (updates: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams);
    for (const [k, v] of Object.entries(updates)) {
      if (v === null || v === '') next.delete(k);
      else next.set(k, v);
    }
    setSearchParams(next, {replace: true});
  };

  const filteredData = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return trackedOrders.filter((entry) => {
      if (statusFilter !== 'ALL') {
        if ((entry.lastSnapshot?.status ?? 'UNKNOWN') !== statusFilter) return false;
      }
      if (!q) return true;
      return (
        entry.id.toLowerCase().includes(q) ||
        (entry.localCreationMeta?.restaurant_id ?? '').toLowerCase().includes(q) ||
        (entry.lastSnapshot?.rider_id ?? '').toLowerCase().includes(q)
      );
    });
  }, [searchQuery, statusFilter, trackedOrders]);

  const sorting: SortingState = useMemo(
    () => [{id: sortField, desc: sortDir === 'desc'}],
    [sortDir, sortField],
  );

  const columns = useMemo<LegacyColumnDef<TrackedOrderEntry>[]>(
    () => [
      {
        accessorKey: 'id',
        header: 'Order ID',
        cell: ({row}) => (
          <button
            type="button"
            onClick={() => updateParam({selected: row.original.id})}
            className="font-mono text-[12px] font-medium text-ink hover:text-accent hover:underline underline-offset-2 text-left"
          >
            {row.original.id}
          </button>
        ),
      },
      {
        id: 'customer',
        header: 'Customer',
        enableSorting: false,
        cell: () => <span className="text-ink-muted">—</span>,
      },
      {
        id: 'restaurant',
        header: 'Restaurant',
        accessorFn: (row) => row.localCreationMeta?.restaurant_id ?? '',
        cell: ({row}) =>
          row.original.localCreationMeta?.restaurant_id ? (
            <span
              className="font-mono text-[12px] text-ink"
              title="Saved locally when created in this browser"
            >
              {row.original.localCreationMeta.restaurant_id}
            </span>
          ) : (
            <span className="text-ink-muted">—</span>
          ),
      },
      {
        id: 'total',
        header: 'Total',
        accessorFn: (row) => row.lastSnapshot?.total ?? -1,
        cell: ({row}) => (
          <span className="font-mono tabular-nums text-[12px] text-ink">
            {formatAmount(row.original.lastSnapshot?.total)}
          </span>
        ),
      },
      {
        id: 'status',
        header: 'Status',
        accessorFn: (row) => row.lastSnapshot?.status ?? '',
        cell: ({row}) =>
          row.original.lastSnapshot?.status ? (
            <StatusBadge status={row.original.lastSnapshot.status} />
          ) : (
            <span className="text-[12px] text-ink-muted">Unfetched</span>
          ),
      },
      {
        id: 'eta',
        header: 'ETA',
        accessorFn: (row) => row.lastSnapshot?.eta_seconds ?? -1,
        cell: ({row}) => (
          <span className="font-mono tabular-nums text-[12px] text-ink-secondary">
            {formatEta(row.original.lastSnapshot?.eta_seconds)}
          </span>
        ),
      },
      {
        id: 'addedAt',
        header: 'Tracked since',
        accessorFn: (row) => row.localCreationMeta?.created_at ?? row.addedAt,
        cell: ({row}) => (
          <span className="font-mono tabular-nums text-[12px] text-ink-secondary whitespace-nowrap">
            {formatDateTime(row.original.localCreationMeta?.created_at ?? row.original.addedAt)}
          </span>
        ),
      },
      {
        id: 'actions',
        header: 'Actions',
        enableSorting: false,
        cell: ({row}) => (
          <div className="flex items-center justify-end gap-1">
            <Link
              to={`/tracking?order=${encodeURIComponent(row.original.id)}`}
              title="Open live tracking"
              aria-label={`Track order ${row.original.id}`}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-ink-secondary hover:bg-surface-hover hover:text-ink"
            >
              <MapPin className="h-3.5 w-3.5" />
            </Link>
            <Link
              to={`/orders/${encodeURIComponent(row.original.id)}`}
              title="Open full page"
              aria-label={`Open full page for ${row.original.id}`}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-ink-secondary hover:bg-surface-hover hover:text-ink"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
            {!settings.demoMode && (
              <button
                type="button"
                onClick={() => forgetOrder(row.original.id)}
                title="Remove from local browser registry"
                aria-label={`Remove ${row.original.id} from tracked list`}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-ink-secondary hover:bg-danger-bg hover:text-danger"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [forgetOrder, settings.demoMode, searchParams],
  );

  const table = useLegacyTable({
    data: filteredData,
    columns,
    state: {
      sorting,
      pagination: {pageIndex, pageSize: 10},
    },
    onSortingChange: (updater) => {
      const next = typeof updater === 'function' ? updater(sorting) : updater;
      const first = next[0];
      updateParam({
        sort: first?.id ?? 'addedAt',
        dir: first?.desc ? 'desc' : 'asc',
        page: '0',
      });
    },
    onPaginationChange: (updater) => {
      const next =
        typeof updater === 'function' ? updater({pageIndex, pageSize: 10}) : updater;
      updateParam({page: String(next.pageIndex)});
    },
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = lookupId.trim();
    if (!id) return;
    setLookingUp(true);
    try {
      const fetched = await repos.orders.getById(id);
      recordOrder({
        id: fetched.id,
        source: 'lookup',
        lastSnapshot: fetched,
        lastFetchedAt: new Date().toISOString(),
      });
      setLookupId('');
      updateParam({selected: fetched.id});
      pushToast({tone: 'success', title: 'Order loaded', description: `${fetched.id} (${fetched.status})`});
    } catch (error) {
      pushToast({
        tone: 'danger',
        title: 'Lookup failed',
        description: error instanceof Error ? error.message : 'Unable to fetch order.',
      });
    } finally {
      setLookingUp(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Orders"
        meta={settings.demoMode ? 'Demo fixtures' : 'Tracked in this browser'}
        description="The backend has no list-orders endpoint. This table shows only orders created or looked up in this browser, fetched individually via GET /api/orders/{order_id}."
        actions={
          <Button
            variant="primary"
            onClick={() => setCreateOpen(true)}
            disabled={settings.demoMode}
          >
            <Plus className="h-4 w-4" />
            Create order
          </Button>
        }
      />

      {/* Lookup by ID + Filters */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        <form onSubmit={handleLookup} className="lg:col-span-5 flex gap-2">
          <Input
            value={lookupId}
            onChange={(e) => setLookupId(e.target.value)}
            placeholder="Look up Order ID via API..."
            aria-label="Look up Order ID"
            className="font-mono text-[12px]"
          />
          <Button type="submit" variant="secondary" loading={lookingUp} disabled={!lookupId.trim()}>
            Fetch
          </Button>
        </form>

        <div className="lg:col-span-7 flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-ink-muted"
              aria-hidden="true"
            />
            <Input
              value={searchQuery}
              onChange={(e) => updateParam({q: e.target.value, page: '0'})}
              placeholder="Filter tracked orders by ID, restaurant, or rider..."
              aria-label="Filter tracked orders"
              className="pl-8"
            />
          </div>
          <Select
            aria-label="Filter by order status"
            value={statusFilter}
            onChange={(e) => updateParam({status: e.target.value === 'ALL' ? null : e.target.value, page: '0'})}
            className="sm:w-44"
          >
            <option value="ALL">All statuses</option>
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {trackedOrders.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No orders tracked in this browser"
          description="Because there is no backend list endpoint, orders appear here once you create one or look up an existing Order ID."
          action={
            <>
              <Button variant="primary" onClick={() => setCreateOpen(true)} disabled={settings.demoMode}>
                <Plus className="h-4 w-4" />
                Create order
              </Button>
              <Button variant="secondary" onClick={() => navigate('/settings')}>
                Configure token / Demo mode
              </Button>
            </>
          }
        />
      ) : filteredData.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No tracked orders match your filter"
          description="Clear the search query or status filter to view all orders tracked in this browser."
          action={
            <Button
              variant="secondary"
              onClick={() => updateParam({q: null, status: null, page: '0'})}
            >
              Clear filters
            </Button>
          }
        />
      ) : (
        <>
          {/* Desktop table */}
          <Panel className="hidden md:block overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-[13px]">
                <thead>
                  {table.getHeaderGroups().map((group) => (
                    <tr key={group.id} className="border-b border-border bg-surface/60">
                      {group.headers.map((header) => {
                        const canSort = header.column.getCanSort();
                        const isRight =
                          header.id === 'total' || header.id === 'eta' || header.id === 'actions';
                        return (
                          <th
                            key={header.id}
                            scope="col"
                            className={`h-9 px-4 text-[12px] font-medium text-ink-secondary whitespace-nowrap ${
                              isRight ? 'text-right' : 'text-left'
                            }`}
                          >
                            {canSort ? (
                              <button
                                type="button"
                                onClick={header.column.getToggleSortingHandler()}
                                className={`inline-flex items-center gap-1 hover:text-ink ${
                                  isRight ? 'ml-auto' : ''
                                }`}
                              >
                                {flexRender(header.column.columnDef.header, header.getContext())}
                                <ArrowUpDown className="h-3 w-3 text-ink-muted" aria-hidden="true" />
                              </button>
                            ) : (
                              flexRender(header.column.columnDef.header, header.getContext())
                            )}
                          </th>
                        );
                      })}
                    </tr>
                  ))}
                </thead>
                <tbody className="divide-y divide-border">
                  {table.getRowModel().rows.map((row) => (
                    <tr
                      key={row.id}
                      className="h-11 hover:bg-surface/60 transition-colors"
                    >
                      {row.getVisibleCells().map((cell) => {
                        const isRight =
                          cell.column.id === 'total' ||
                          cell.column.id === 'eta' ||
                          cell.column.id === 'actions';
                        return (
                          <td
                            key={cell.id}
                            className={`px-4 py-2 ${isRight ? 'text-right' : 'text-left'}`}
                          >
                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>

          {/* Mobile cards */}
          <div className="flex flex-col gap-2.5 md:hidden">
            {table.getRowModel().rows.map((row) => {
              const entry = row.original;
              return (
                <Panel key={entry.id} className="p-3.5 flex flex-col gap-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => updateParam({selected: entry.id})}
                      className="font-mono text-[13px] font-semibold text-ink hover:text-accent break-all text-left"
                    >
                      {entry.id}
                    </button>
                    {entry.lastSnapshot?.status ? (
                      <StatusBadge status={entry.lastSnapshot.status} />
                    ) : (
                      <span className="text-[12px] text-ink-muted">Unfetched</span>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[12px]">
                    <div>
                      <span className="text-ink-muted">Restaurant</span>
                      <p className="font-mono text-ink truncate">
                        {entry.localCreationMeta?.restaurant_id ?? '—'}
                      </p>
                    </div>
                    <div>
                      <span className="text-ink-muted">Total</span>
                      <p className="font-mono tabular-nums text-ink">
                        {formatAmount(entry.lastSnapshot?.total)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between border-t border-border pt-2">
                    <span className="font-mono text-[11px] text-ink-muted tabular-nums">
                      {formatDateTime(entry.localCreationMeta?.created_at ?? entry.addedAt)}
                    </span>
                    <div className="flex items-center gap-2">
                      <Link
                        to={`/tracking?order=${encodeURIComponent(entry.id)}`}
                        className="text-[12px] font-medium text-ink hover:text-accent"
                      >
                        Track
                      </Link>
                      <Button size="sm" variant="secondary" onClick={() => updateParam({selected: entry.id})}>
                        Details
                      </Button>
                    </div>
                  </div>
                </Panel>
              );
            })}
          </div>

          {/* Pagination */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-ink-secondary">
            <span className="tabular-nums">
              Showing {table.getRowModel().rows.length} of {filteredData.length} tracked orders
            </span>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="secondary"
                disabled={!table.getCanPreviousPage()}
                onClick={() => table.previousPage()}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </Button>
              <span className="font-mono tabular-nums px-1">
                {pageIndex + 1} / {Math.max(table.getPageCount(), 1)}
              </span>
              <Button
                size="sm"
                variant="secondary"
                disabled={!table.getCanNextPage()}
                onClick={() => table.nextPage()}
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </>
      )}

      <p className="text-[11px] text-ink-muted">
        Missing backend fields (customer, payment status) display as —. Monetary totals show raw numeric values because OpenAPI does not specify a currency code.
      </p>

      <Drawer
        open={Boolean(selectedOrderId)}
        onClose={() => updateParam({selected: null})}
        title={selectedOrderId ?? ''}
        subtitle="Order detail"
      >
        {selectedOrderId && <OrderDetailView orderId={selectedOrderId} showFullPageLink />}
      </Drawer>

      <CreateOrderDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(order) => updateParam({selected: order.id})}
      />
    </div>
  );
}
