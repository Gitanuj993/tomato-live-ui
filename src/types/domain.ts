import type {components} from '../types/api.generated';

export type OrderStatus = components['schemas']['OrderStatus'];
export type OrderResponse = components['schemas']['OrderResponse'];
export type CreateOrderRequest = components['schemas']['CreateOrderRequest'];
export type OrderItem = components['schemas']['OrderItem'];
export type StatusUpdateRequest = components['schemas']['StatusUpdateRequest'];
export type LoginRequest = components['schemas']['LoginRequest'];
export type TokenResponse = components['schemas']['TokenResponse'];
export type LocationPing = components['schemas']['LocationPing'];
export type Offer = components['schemas']['Offer'];
export type OffersResponse = components['schemas']['OffersResponse'];
export type AcceptResponse = components['schemas']['AcceptResponse'];
export type WebhookEvent = components['schemas']['WebhookEvent'];
export type AskRequest = components['schemas']['AskRequest'];
export type AskResponse = components['schemas']['AskResponse'];
export type ActorsRequest = components['schemas']['ActorsRequest'];
export type ActorsResponse = components['schemas']['ActorsResponse'];
export type HTTPValidationError = components['schemas']['HTTPValidationError'];
export type ValidationErrorDetail = components['schemas']['ValidationError'];

export interface LocalOrderCreationMeta {
  restaurant_id: string;
  items: OrderItem[];
  delivery_lat: number;
  delivery_lng: number;
  created_at: string;
  idempotency_key: string;
}

export interface TrackedOrderEntry {
  id: string;
  addedAt: string;
  source: 'created' | 'lookup' | 'demo';
  /** Stored only when created in this browser. Never fetched from API. */
  localCreationMeta?: LocalOrderCreationMeta;
  /** Last authoritative snapshot returned by GET/POST API responses. */
  lastSnapshot?: OrderResponse;
  lastFetchedAt?: string;
}

export interface TrackedRiderEntry {
  id: string;
  addedAt: string;
  source: 'manual' | 'order' | 'eval' | 'demo';
  lastKnownLocation?: {
    lat: number;
    lng: number;
    updatedAt: string;
    source: 'sse' | 'dev_ping' | 'demo';
  };
  lastOffersFetchedAt?: string;
}

export interface ObservedOrderEvent {
  id: string;
  orderId: string;
  timestamp: string;
  kind: 'created' | 'status_change' | 'snapshot' | 'rider_location' | 'eta' | 'offer_accepted';
  label: string;
  detail?: string;
  source: 'session' | 'sse' | 'demo';
}

export interface SessionAcceptedOffer {
  offer_id: string;
  order_id: string;
  rider_id: string;
  status: string;
  acceptedAt: string;
}

export interface SessionNotification {
  id: string;
  timestamp: string;
  tone: 'info' | 'success' | 'warning' | 'danger';
  title: string;
  message: string;
  href?: string;
  read: boolean;
}

export interface SupportMessage {
  id: string;
  role: 'user' | 'assistant' | 'error';
  content: string;
  order_id?: string | null;
  delay_reason?: string | null;
  timestamp: string;
  retryPayload?: AskRequest;
}

export interface HealthCheckResult {
  endpoint: '/' | '/health' | '/ready';
  ok: boolean;
  status: number | null;
  latencyMs: number | null;
  checkedAt: string;
  data: unknown;
  error?: string;
}

export type TrackingEventType = 'snapshot' | 'status' | 'rider_location' | 'eta' | 'message';

export interface TrackingStreamEvent {
  id: string;
  event: TrackingEventType;
  receivedAt: string;
  raw: string;
  parsed: Record<string, unknown> | null;
}

export type TrackingConnectionState = 'idle' | 'connecting' | 'live' | 'stale' | 'offline' | 'paused' | 'ended';

export type ThemeMode = 'light' | 'dark' | 'system';

export interface AppSettings {
  theme: ThemeMode;
  demoMode: boolean;
  apiBaseUrlOverride: string;
  trackingStaleMs: number;
  pollingFallbackMs: number;
}
