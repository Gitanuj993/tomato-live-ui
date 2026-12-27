import {
  DEMO_HEALTH,
  DEMO_OFFERS_BY_RIDER,
  DEMO_ORDERS,
  DEMO_RIDERS,
  getDemoOrderSnapshot,
} from '../demo/fixtures';
import type {
  AcceptResponse,
  ActorsRequest,
  ActorsResponse,
  AskRequest,
  AskResponse,
  CreateOrderRequest,
  HealthCheckResult,
  LocationPing,
  OffersResponse,
  OrderResponse,
  OrderStatus,
  TrackedOrderEntry,
  TrackedRiderEntry,
  WebhookEvent,
} from '../types/domain';
import {endpoints} from './endpoints';
import {ApiError} from './errors';
import {loadTrackedOrders, loadTrackedRiders} from './trackedRegistry';

export interface OrderRepository {
  listTracked(): TrackedOrderEntry[];
  getById(orderId: string, signal?: AbortSignal): Promise<OrderResponse>;
  create(body: CreateOrderRequest, idempotencyKey: string, signal?: AbortSignal): Promise<OrderResponse>;
  updateStatus(orderId: string, status: OrderStatus, signal?: AbortSignal): Promise<OrderResponse>;
}

export interface RiderRepository {
  listTracked(): TrackedRiderEntry[];
  listOffers(riderId: string, signal?: AbortSignal): Promise<OffersResponse>;
  acceptOffer(riderId: string, offerId: string, signal?: AbortSignal): Promise<AcceptResponse>;
  postLocation(riderId: string, ping: LocationPing, signal?: AbortSignal): Promise<void>;
}

export interface SystemRepository {
  checkHealth(endpoint: '/' | '/health' | '/ready', signal?: AbortSignal): Promise<HealthCheckResult>;
}

export interface SupportRepository {
  ask(body: AskRequest, signal?: AbortSignal): Promise<AskResponse>;
}

export interface PaymentRepository {
  sendWebhook(body: WebhookEvent, signature: string, signal?: AbortSignal): Promise<unknown>;
}

export interface EvalRepository {
  createActors(body: ActorsRequest, signal?: AbortSignal): Promise<ActorsResponse>;
}

export interface RepositoryBundle {
  orders: OrderRepository;
  riders: RiderRepository;
  system: SystemRepository;
  support: SupportRepository;
  payments: PaymentRepository;
  eval: EvalRepository;
}

function demoWriteBlocked(action: string): never {
  throw new ApiError({
    kind: 'demo_blocked',
    message: `${action} is disabled while Demo Mode is active. Turn off Demo Mode in Settings to send live requests.`,
  });
}

export const liveRepositories: RepositoryBundle = {
  orders: {
    listTracked: () => loadTrackedOrders(),
    getById: (orderId, signal) => endpoints.orders.get(orderId, signal),
    create: (body, idempotencyKey, signal) => endpoints.orders.create(body, idempotencyKey, signal),
    updateStatus: (orderId, status, signal) =>
      endpoints.orders.updateStatus(orderId, {status}, signal),
  },
  riders: {
    listTracked: () => loadTrackedRiders(),
    listOffers: (riderId, signal) => endpoints.riders.listOffers(riderId, signal),
    acceptOffer: (riderId, offerId, signal) =>
      endpoints.riders.acceptOffer(riderId, offerId, signal),
    postLocation: (riderId, ping, signal) => endpoints.riders.postLocation(riderId, ping, signal),
  },
  system: {
    checkHealth: (endpoint, signal) => endpoints.meta.check(endpoint, signal),
  },
  support: {
    ask: (body, signal) => endpoints.support.ask(body, signal),
  },
  payments: {
    sendWebhook: (body, signature, signal) => endpoints.payments.sendWebhook(body, signature, signal),
  },
  eval: {
    createActors: (body, signal) => endpoints.eval.createActors(body, signal),
  },
};

export const demoRepositories: RepositoryBundle = {
  orders: {
    listTracked: () => DEMO_ORDERS,
    getById: async (orderId) => {
      const found = getDemoOrderSnapshot(orderId);
      if (!found) {
        throw new ApiError({
          kind: 'not_found',
          status: 404,
          message: `Demo order "${orderId}" was not found in fixtures.`,
        });
      }
      return found;
    },
    create: async () => demoWriteBlocked('Creating orders'),
    updateStatus: async () => demoWriteBlocked('Updating order status'),
  },
  riders: {
    listTracked: () => DEMO_RIDERS,
    listOffers: async (riderId) => ({
      offers: DEMO_OFFERS_BY_RIDER[riderId] ?? [],
    }),
    acceptOffer: async () => demoWriteBlocked('Accepting offers'),
    postLocation: async () => demoWriteBlocked('Posting rider locations'),
  },
  system: {
    checkHealth: async (endpoint) =>
      DEMO_HEALTH.find((item) => item.endpoint === endpoint) ?? DEMO_HEALTH[0],
  },
  support: {
    ask: async () => demoWriteBlocked('Sending support questions'),
  },
  payments: {
    sendWebhook: async () => demoWriteBlocked('Sending test webhooks'),
  },
  eval: {
    createActors: async () => demoWriteBlocked('Creating eval actors'),
  },
};

export function getRepositories(demoMode: boolean): RepositoryBundle {
  return demoMode ? demoRepositories : liveRepositories;
}
