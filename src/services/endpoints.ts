import type {
  AcceptResponse,
  ActorsRequest,
  ActorsResponse,
  AskRequest,
  AskResponse,
  CreateOrderRequest,
  HealthCheckResult,
  LocationPing,
  LoginRequest,
  OffersResponse,
  OrderResponse,
  StatusUpdateRequest,
  TokenResponse,
  WebhookEvent,
} from '../types/domain';
import {apiClient, type TomatoApiClient} from './apiClient';
import {isApiError} from './errors';

export function createEndpoints(client: TomatoApiClient = apiClient) {
  return {
    meta: {
      async check(endpoint: '/' | '/health' | '/ready', signal?: AbortSignal): Promise<HealthCheckResult> {
        const checkedAt = new Date().toISOString();
        const started = performance.now();
        try {
          const resolvedRoot = endpoint === '/' && !/^https?:\/\//i.test(client.resolveUrl('/'));
          const requestPath = resolvedRoot ? '/__api_root' : endpoint;
          const res = await client.rawRequest<unknown>(requestPath, {
            method: 'GET',
            signal,
            includeAuth: false,
            isWrite: false,
          });
          return {
            endpoint,
            ok: res.ok,
            status: res.status,
            latencyMs: res.latencyMs,
            checkedAt,
            data: res.data,
          };
        } catch (error) {
          return {
            endpoint,
            ok: false,
            status: isApiError(error) ? error.status : null,
            latencyMs: Math.round(performance.now() - started),
            checkedAt,
            data: null,
            error: error instanceof Error ? error.message : 'Health check failed.',
          };
        }
      },
    },
    auth: {
      login(body: LoginRequest, signal?: AbortSignal) {
        return client.request<TokenResponse>('/api/auth/login', {
          method: 'POST',
          body,
          signal,
          includeAuth: false,
          skipUnauthorizedHandler: true,
          isWrite: true,
        });
      },
    },
    orders: {
      create(body: CreateOrderRequest, idempotencyKey: string, signal?: AbortSignal) {
        return client.request<OrderResponse>('/api/orders', {
          method: 'POST',
          headers: {'Idempotency-Key': idempotencyKey},
          body,
          signal,
          includeAuth: true,
          isWrite: true,
        });
      },
      get(orderId: string, signal?: AbortSignal) {
        return client.request<OrderResponse>(`/api/orders/${encodeURIComponent(orderId)}`, {
          method: 'GET',
          signal,
          includeAuth: true,
          isWrite: false,
        });
      },
      updateStatus(orderId: string, body: StatusUpdateRequest, signal?: AbortSignal) {
        return client.request<OrderResponse>(`/api/orders/${encodeURIComponent(orderId)}/status`, {
          method: 'POST',
          body,
          signal,
          includeAuth: true,
          isWrite: true,
        });
      },
    },
    riders: {
      postLocation(riderId: string, body: LocationPing, signal?: AbortSignal) {
        return client.request<void>(`/api/riders/${encodeURIComponent(riderId)}/location`, {
          method: 'POST',
          body,
          signal,
          includeAuth: true,
          isWrite: true,
        });
      },
      listOffers(riderId: string, signal?: AbortSignal) {
        return client.request<OffersResponse>(`/api/riders/${encodeURIComponent(riderId)}/offers`, {
          method: 'GET',
          signal,
          includeAuth: true,
          isWrite: false,
        });
      },
      acceptOffer(riderId: string, offerId: string, signal?: AbortSignal) {
        return client.request<AcceptResponse>(
          `/api/riders/${encodeURIComponent(riderId)}/offers/${encodeURIComponent(offerId)}/accept`,
          {
            method: 'POST',
            signal,
            includeAuth: true,
            isWrite: true,
          },
        );
      },
    },
    payments: {
      sendWebhook(body: WebhookEvent, signature: string, signal?: AbortSignal) {
        return client.request<unknown>('/api/payments/webhook', {
          method: 'POST',
          headers: {'X-Signature': signature},
          body,
          signal,
          includeAuth: false,
          isWrite: true,
        });
      },
    },
    support: {
      ask(body: AskRequest, signal?: AbortSignal) {
        return client.request<AskResponse>('/api/support/ask', {
          method: 'POST',
          body,
          signal,
          includeAuth: true,
          isWrite: true,
        });
      },
    },
    eval: {
      createActors(body: ActorsRequest, signal?: AbortSignal) {
        return client.request<ActorsResponse>('/api/eval/actors', {
          method: 'POST',
          body,
          signal,
          includeAuth: true,
          isWrite: true,
        });
      },
    },
  };
}

export const endpoints = createEndpoints(apiClient);
