import type {components} from '../types/api.generated';

export type OrderStatus = components['schemas']['OrderStatus'];

export const ORDER_STATUSES: readonly OrderStatus[] = [
  'PLACED',
  'ACCEPTED',
  'READY',
  'PICKED_UP',
  'DELIVERED',
  'CANCELLED',
] as const;

export const TERMINAL_ORDER_STATUSES: ReadonlySet<string> = new Set(['DELIVERED', 'CANCELLED']);

export const ACTIVE_ORDER_STATUSES: ReadonlySet<string> = new Set([
  'PLACED',
  'ACCEPTED',
  'READY',
  'PICKED_UP',
]);

export type StatusTone = 'neutral' | 'info' | 'warning' | 'success' | 'danger';

export interface OrderStatusMeta {
  value: string;
  label: string;
  tone: StatusTone;
  description: string;
  isTerminal: boolean;
}

const STATUS_MAP: Record<OrderStatus, OrderStatusMeta> = {
  PLACED: {
    value: 'PLACED',
    label: 'Placed',
    tone: 'neutral',
    description: 'Order created and awaiting acceptance.',
    isTerminal: false,
  },
  ACCEPTED: {
    value: 'ACCEPTED',
    label: 'Accepted',
    tone: 'info',
    description: 'Accepted for fulfillment.',
    isTerminal: false,
  },
  READY: {
    value: 'READY',
    label: 'Ready',
    tone: 'warning',
    description: 'Ready for rider pickup.',
    isTerminal: false,
  },
  PICKED_UP: {
    value: 'PICKED_UP',
    label: 'Picked up',
    tone: 'info',
    description: 'Picked up by rider.',
    isTerminal: false,
  },
  DELIVERED: {
    value: 'DELIVERED',
    label: 'Delivered',
    tone: 'success',
    description: 'Completed delivery.',
    isTerminal: true,
  },
  CANCELLED: {
    value: 'CANCELLED',
    label: 'Cancelled',
    tone: 'danger',
    description: 'Order was cancelled.',
    isTerminal: true,
  },
};

export function getOrderStatusMeta(status: string | null | undefined): OrderStatusMeta {
  if (!status) {
    return {
      value: 'UNKNOWN',
      label: 'Unknown',
      tone: 'neutral',
      description: 'Status not provided.',
      isTerminal: false,
    };
  }
  const normalized = status.toUpperCase() as OrderStatus;
  if (normalized in STATUS_MAP) {
    return STATUS_MAP[normalized];
  }
  return {
    value: status,
    label: status,
    tone: 'neutral',
    description: 'Unrecognized backend status value.',
    isTerminal: false,
  };
}

export function isTerminalStatus(status: string | null | undefined): boolean {
  if (!status) return false;
  return TERMINAL_ORDER_STATUSES.has(status.toUpperCase());
}
