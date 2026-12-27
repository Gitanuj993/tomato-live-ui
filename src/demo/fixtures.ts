import type {
  HealthCheckResult,
  ObservedOrderEvent,
  Offer,
  OrderResponse,
  TrackedOrderEntry,
  TrackedRiderEntry,
  TrackingStreamEvent,
} from '../types/domain';

/**
 * Isolated Demo Mode fixtures matching Tomato Live OpenAPI v0.1.0 shapes.
 * NEVER imported by live paths and NEVER used as an error fallback.
 */

const now = Date.now();
const minsAgo = (m: number) => new Date(now - m * 60_000).toISOString();

export const DEMO_ORDERS: TrackedOrderEntry[] = [
  {
    id: 'ord_demo_9014',
    addedAt: minsAgo(42),
    source: 'demo',
    localCreationMeta: {
      restaurant_id: 'rest_demo_saffron',
      items: [
        {name: 'Margherita Woodfire Pizza', quantity: 1, unit_price: 16.5},
        {name: 'Roasted Garlic Knots', quantity: 2, unit_price: 6.25},
      ],
      delivery_lat: 37.7897,
      delivery_lng: -122.4014,
      created_at: minsAgo(42),
      idempotency_key: 'demo-idem-9014',
    },
    lastSnapshot: {
      id: 'ord_demo_9014',
      status: 'PICKED_UP',
      total: 29.0,
      rider_id: 'rdr_demo_102',
      eta_seconds: 420,
    },
    lastFetchedAt: minsAgo(1),
  },
  {
    id: 'ord_demo_9015',
    addedAt: minsAgo(28),
    source: 'demo',
    localCreationMeta: {
      restaurant_id: 'rest_demo_noodlelab',
      items: [
        {name: 'Spicy Miso Ramen', quantity: 2, unit_price: 15.0},
        {name: 'Chilled Yuzu Tea', quantity: 2, unit_price: 4.5},
      ],
      delivery_lat: 37.7824,
      delivery_lng: -122.4112,
      created_at: minsAgo(28),
      idempotency_key: 'demo-idem-9015',
    },
    lastSnapshot: {
      id: 'ord_demo_9015',
      status: 'READY',
      total: 39.0,
      rider_id: 'rdr_demo_108',
      eta_seconds: 780,
    },
    lastFetchedAt: minsAgo(2),
  },
  {
    id: 'ord_demo_9016',
    addedAt: minsAgo(15),
    source: 'demo',
    localCreationMeta: {
      restaurant_id: 'rest_demo_bakery',
      items: [{name: 'Sourdough Lunch Box', quantity: 1, unit_price: 18.75}],
      delivery_lat: 37.7751,
      delivery_lng: -122.4193,
      created_at: minsAgo(15),
      idempotency_key: 'demo-idem-9016',
    },
    lastSnapshot: {
      id: 'ord_demo_9016',
      status: 'ACCEPTED',
      total: 18.75,
      rider_id: null,
      eta_seconds: 1260,
    },
    lastFetchedAt: minsAgo(3),
  },
  {
    id: 'ord_demo_9017',
    addedAt: minsAgo(6),
    source: 'demo',
    localCreationMeta: {
      restaurant_id: 'rest_demo_tacos',
      items: [{name: 'Charred Corn Tacos (3)', quantity: 2, unit_price: 12.0}],
      delivery_lat: 37.7689,
      delivery_lng: -122.4268,
      created_at: minsAgo(6),
      idempotency_key: 'demo-idem-9017',
    },
    lastSnapshot: {
      id: 'ord_demo_9017',
      status: 'PLACED',
      total: 24.0,
      rider_id: null,
      eta_seconds: null,
    },
    lastFetchedAt: minsAgo(1),
  },
  {
    id: 'ord_demo_9012',
    addedAt: minsAgo(95),
    source: 'demo',
    localCreationMeta: {
      restaurant_id: 'rest_demo_saffron',
      items: [{name: 'Truffle Mushroom Flatbread', quantity: 1, unit_price: 21.0}],
      delivery_lat: 37.7918,
      delivery_lng: -122.4085,
      created_at: minsAgo(95),
      idempotency_key: 'demo-idem-9012',
    },
    lastSnapshot: {
      id: 'ord_demo_9012',
      status: 'DELIVERED',
      total: 21.0,
      rider_id: 'rdr_demo_102',
      eta_seconds: 0,
    },
    lastFetchedAt: minsAgo(52),
  },
  {
    id: 'ord_demo_9011',
    addedAt: minsAgo(118),
    source: 'demo',
    localCreationMeta: {
      restaurant_id: 'rest_demo_noodlelab',
      items: [{name: 'Sesame Cold Noodles', quantity: 1, unit_price: 14.25}],
      delivery_lat: 37.7793,
      delivery_lng: -122.3982,
      created_at: minsAgo(118),
      idempotency_key: 'demo-idem-9011',
    },
    lastSnapshot: {
      id: 'ord_demo_9011',
      status: 'CANCELLED',
      total: 14.25,
      rider_id: null,
      eta_seconds: null,
    },
    lastFetchedAt: minsAgo(102),
  },
];

export const DEMO_RIDERS: TrackedRiderEntry[] = [
  {
    id: 'rdr_demo_102',
    addedAt: minsAgo(120),
    source: 'demo',
    lastKnownLocation: {
      lat: 37.7852,
      lng: -122.4058,
      updatedAt: minsAgo(1),
      source: 'demo',
    },
    lastOffersFetchedAt: minsAgo(2),
  },
  {
    id: 'rdr_demo_108',
    addedAt: minsAgo(90),
    source: 'demo',
    lastKnownLocation: {
      lat: 37.7791,
      lng: -122.4148,
      updatedAt: minsAgo(2),
      source: 'demo',
    },
    lastOffersFetchedAt: minsAgo(2),
  },
  {
    id: 'rdr_demo_115',
    addedAt: minsAgo(60),
    source: 'demo',
    lastOffersFetchedAt: minsAgo(4),
  },
];

export const DEMO_OFFERS_BY_RIDER: Record<string, Offer[]> = {
  rdr_demo_102: [],
  rdr_demo_108: [{offer_id: 'off_demo_551', order_id: 'ord_demo_9016'}],
  rdr_demo_115: [
    {offer_id: 'off_demo_552', order_id: 'ord_demo_9016'},
    {offer_id: 'off_demo_553', order_id: 'ord_demo_9017'},
  ],
};

export const DEMO_HEALTH: HealthCheckResult[] = [
  {
    endpoint: '/',
    ok: true,
    status: 200,
    latencyMs: 18,
    checkedAt: minsAgo(1),
    data: {service: 'Tomato Live', version: '0.1.0', demo: true},
  },
  {
    endpoint: '/health',
    ok: true,
    status: 200,
    latencyMs: 14,
    checkedAt: minsAgo(1),
    data: {status: 'ok', demo: true},
  },
  {
    endpoint: '/ready',
    ok: true,
    status: 200,
    latencyMs: 22,
    checkedAt: minsAgo(1),
    data: {ready: true, demo: true},
  },
];

export const DEMO_ORDER_EVENTS: ObservedOrderEvent[] = [
  {
    id: 'evt_demo_1',
    orderId: 'ord_demo_9014',
    timestamp: minsAgo(42),
    kind: 'created',
    label: 'Order placed',
    detail: 'Sample demo event',
    source: 'demo',
  },
  {
    id: 'evt_demo_2',
    orderId: 'ord_demo_9014',
    timestamp: minsAgo(36),
    kind: 'status_change',
    label: 'Status updated to ACCEPTED',
    source: 'demo',
  },
  {
    id: 'evt_demo_3',
    orderId: 'ord_demo_9014',
    timestamp: minsAgo(20),
    kind: 'status_change',
    label: 'Status updated to READY',
    source: 'demo',
  },
  {
    id: 'evt_demo_4',
    orderId: 'ord_demo_9014',
    timestamp: minsAgo(11),
    kind: 'status_change',
    label: 'Status updated to PICKED_UP',
    detail: 'Assigned to rdr_demo_102',
    source: 'demo',
  },
  {
    id: 'evt_demo_5',
    orderId: 'ord_demo_9015',
    timestamp: minsAgo(28),
    kind: 'created',
    label: 'Order placed',
    source: 'demo',
  },
  {
    id: 'evt_demo_6',
    orderId: 'ord_demo_9015',
    timestamp: minsAgo(14),
    kind: 'status_change',
    label: 'Status updated to READY',
    source: 'demo',
  },
];

export function getDemoOrderSnapshot(orderId: string): OrderResponse | null {
  return DEMO_ORDERS.find((o) => o.id === orderId)?.lastSnapshot ?? null;
}

export function getDemoTrackingSnapshot(orderId: string): TrackingStreamEvent[] {
  const entry = DEMO_ORDERS.find((o) => o.id === orderId);
  if (!entry?.lastSnapshot) return [];
  const rider = entry.lastSnapshot.rider_id
    ? DEMO_RIDERS.find((r) => r.id === entry.lastSnapshot?.rider_id)
    : undefined;

  const payload = {
    order_id: entry.id,
    status: entry.lastSnapshot.status,
    rider_id: entry.lastSnapshot.rider_id ?? null,
    eta_seconds: entry.lastSnapshot.eta_seconds ?? null,
    ...(rider?.lastKnownLocation
      ? {rider_location: {lat: rider.lastKnownLocation.lat, lng: rider.lastKnownLocation.lng}}
      : {}),
    ...(entry.localCreationMeta
      ? {
          delivery_lat: entry.localCreationMeta.delivery_lat,
          delivery_lng: entry.localCreationMeta.delivery_lng,
        }
      : {}),
  };

  return [
    {
      id: `demo_snap_${orderId}`,
      event: 'snapshot',
      receivedAt: minsAgo(1),
      raw: JSON.stringify(payload),
      parsed: payload,
    },
  ];
}
