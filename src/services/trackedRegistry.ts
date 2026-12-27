import type {
  LocalOrderCreationMeta,
  OrderResponse,
  TrackedOrderEntry,
  TrackedRiderEntry,
} from '../types/domain';

const ORDERS_REGISTRY_KEY = 'tomato_live.tracked_orders.v1';
const RIDERS_REGISTRY_KEY = 'tomato_live.tracked_riders.v1';

function readJson<T>(key: string, fallback: T): T {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors.
  }
}

export function loadTrackedOrders(): TrackedOrderEntry[] {
  const list = readJson<TrackedOrderEntry[]>(ORDERS_REGISTRY_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function upsertTrackedOrder(entry: {
  id: string;
  source?: TrackedOrderEntry['source'];
  localCreationMeta?: LocalOrderCreationMeta;
  lastSnapshot?: OrderResponse;
  lastFetchedAt?: string;
}): TrackedOrderEntry[] {
  const current = loadTrackedOrders();
  const idx = current.findIndex((item) => item.id === entry.id);
  const now = new Date().toISOString();

  if (idx === -1) {
    current.unshift({
      id: entry.id,
      addedAt: now,
      source: entry.source ?? 'lookup',
      localCreationMeta: entry.localCreationMeta,
      lastSnapshot: entry.lastSnapshot,
      lastFetchedAt: entry.lastFetchedAt,
    });
  } else {
    const existing = current[idx];
    current[idx] = {
      ...existing,
      source: entry.source === 'created' ? 'created' : existing.source,
      localCreationMeta: entry.localCreationMeta ?? existing.localCreationMeta,
      lastSnapshot: entry.lastSnapshot ?? existing.lastSnapshot,
      lastFetchedAt: entry.lastFetchedAt ?? existing.lastFetchedAt,
    };
  }

  writeJson(ORDERS_REGISTRY_KEY, current);
  return current;
}

export function removeTrackedOrder(orderId: string): TrackedOrderEntry[] {
  const next = loadTrackedOrders().filter((item) => item.id !== orderId);
  writeJson(ORDERS_REGISTRY_KEY, next);
  return next;
}

export function clearTrackedOrders(): void {
  writeJson(ORDERS_REGISTRY_KEY, []);
}

export function loadTrackedRiders(): TrackedRiderEntry[] {
  const list = readJson<TrackedRiderEntry[]>(RIDERS_REGISTRY_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function upsertTrackedRider(entry: {
  id: string;
  source?: TrackedRiderEntry['source'];
  lastKnownLocation?: TrackedRiderEntry['lastKnownLocation'];
  lastOffersFetchedAt?: string;
}): TrackedRiderEntry[] {
  const current = loadTrackedRiders();
  const idx = current.findIndex((item) => item.id === entry.id);
  const now = new Date().toISOString();

  if (idx === -1) {
    current.unshift({
      id: entry.id,
      addedAt: now,
      source: entry.source ?? 'manual',
      lastKnownLocation: entry.lastKnownLocation,
      lastOffersFetchedAt: entry.lastOffersFetchedAt,
    });
  } else {
    const existing = current[idx];
    current[idx] = {
      ...existing,
      lastKnownLocation: entry.lastKnownLocation ?? existing.lastKnownLocation,
      lastOffersFetchedAt: entry.lastOffersFetchedAt ?? existing.lastOffersFetchedAt,
    };
  }

  writeJson(RIDERS_REGISTRY_KEY, current);
  return current;
}

export function removeTrackedRider(riderId: string): TrackedRiderEntry[] {
  const next = loadTrackedRiders().filter((item) => item.id !== riderId);
  writeJson(RIDERS_REGISTRY_KEY, next);
  return next;
}

export function clearTrackedRiders(): void {
  writeJson(RIDERS_REGISTRY_KEY, []);
}
