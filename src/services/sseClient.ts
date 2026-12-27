import type {TrackingEventType, TrackingStreamEvent} from '../types/domain';
import {generateUuid} from '../lib/utils';
import {normalizeFetchError, normalizeHttpError} from './errors';

export interface SseStreamCallbacks {
  onOpen?: () => void;
  onEvent: (event: TrackingStreamEvent) => void;
  onError?: (error: Error) => void;
  onClose?: () => void;
}

const KNOWN_EVENTS = new Set<TrackingEventType>([
  'snapshot',
  'status',
  'rider_location',
  'eta',
  'message',
]);

function normalizeEventType(raw: string): TrackingEventType {
  const cleaned = raw.trim().toLowerCase() as TrackingEventType;
  return KNOWN_EVENTS.has(cleaned) ? cleaned : 'message';
}

function parseJsonObject(raw: string): Record<string, unknown> | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = JSON.parse(trimmed);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/**
 * Parses an SSE text chunk stream into individual frames.
 * Exposed for unit testing.
 */
export function createSseParser(onFrame: (eventType: string, data: string) => void) {
  let buffer = '';
  let currentEvent = 'message';
  let dataLines: string[] = [];

  const flush = () => {
    if (dataLines.length > 0) {
      onFrame(currentEvent, dataLines.join('\n'));
    }
    currentEvent = 'message';
    dataLines = [];
  };

  return {
    push(chunk: string) {
      buffer += chunk.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
      let newlineIdx = buffer.indexOf('\n');
      while (newlineIdx !== -1) {
        const line = buffer.slice(0, newlineIdx);
        buffer = buffer.slice(newlineIdx + 1);

        if (line === '') {
          flush();
        } else if (line.startsWith(':')) {
          // Heartbeat comment; ignore
        } else if (line.startsWith('event:')) {
          currentEvent = line.slice(6).trim() || 'message';
        } else if (line.startsWith('data:')) {
          dataLines.push(line.slice(5).trimStart());
        }

        newlineIdx = buffer.indexOf('\n');
      }
    },
    end() {
      flush();
    },
  };
}

/**
 * Opens an SSE stream against GET /api/orders/{order_id}/track using fetch streaming
 * so Authorization headers and AbortController teardown work cleanly.
 */
export async function streamOrderTracking(options: {
  url: string;
  headers?: Record<string, string>;
  signal: AbortSignal;
  callbacks: SseStreamCallbacks;
}): Promise<void> {
  const {url, headers, signal, callbacks} = options;

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'text/event-stream, application/json',
        ...(headers ?? {}),
      },
      signal,
    });

    if (!response.ok) {
      const text = await response.text();
      let payload: unknown = text;
      try {
        payload = text ? JSON.parse(text) : null;
      } catch {
        // leave text as payload
      }
      throw normalizeHttpError(response.status, payload, url);
    }

    callbacks.onOpen?.();

    const contentType = response.headers.get('content-type') ?? '';
    // Graceful support if server responds with a single JSON snapshot instead of SSE.
    if (contentType.includes('application/json') && !contentType.includes('text/event-stream')) {
      const text = await response.text();
      callbacks.onEvent({
        id: generateUuid(),
        event: 'snapshot',
        receivedAt: new Date().toISOString(),
        raw: text,
        parsed: parseJsonObject(text),
      });
      callbacks.onClose?.();
      return;
    }

    if (!response.body) {
      throw new Error('Readable stream is unavailable in this browser environment.');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    const parser = createSseParser((eventName, data) => {
      callbacks.onEvent({
        id: generateUuid(),
        event: normalizeEventType(eventName),
        receivedAt: new Date().toISOString(),
        raw: data,
        parsed: parseJsonObject(data),
      });
    });

    while (true) {
      const {value, done} = await reader.read();
      if (done) break;
      parser.push(decoder.decode(value, {stream: true}));
    }
    parser.push(decoder.decode());
    parser.end();
    callbacks.onClose?.();
  } catch (error) {
    if (signal.aborted) {
      callbacks.onClose?.();
      return;
    }
    const normalized = normalizeFetchError(error, url, false);
    callbacks.onError?.(normalized);
  }
}

export interface ExtractedTrackingFields {
  status?: string;
  riderId?: string;
  etaSeconds?: number;
  riderLat?: number;
  riderLng?: number;
  restaurantLat?: number;
  restaurantLng?: number;
  destinationLat?: number;
  destinationLng?: number;
}

function toFiniteNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

function readCoordPair(obj: unknown): {lat: number; lng: number} | undefined {
  if (!obj || typeof obj !== 'object') return undefined;
  const rec = obj as Record<string, unknown>;
  const lat = toFiniteNumber(rec.lat) ?? toFiniteNumber(rec.latitude);
  const lng = toFiniteNumber(rec.lng) ?? toFiniteNumber(rec.lon) ?? toFiniteNumber(rec.longitude);
  if (lat !== undefined && lng !== undefined && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
    return {lat, lng};
  }
  return undefined;
}

/**
 * Defensively reads known field patterns from SSE event payloads whose OpenAPI
 * response schema is declared as `{}`. Never invents coordinates or values.
 */
export function extractTrackingFields(event: TrackingStreamEvent): ExtractedTrackingFields {
  const payload = event.parsed;
  if (!payload) return {};

  const out: ExtractedTrackingFields = {};
  if (typeof payload.status === 'string') out.status = payload.status;
  if (typeof payload.rider_id === 'string') out.riderId = payload.rider_id;
  if (typeof payload.eta_seconds === 'number' && Number.isFinite(payload.eta_seconds)) {
    out.etaSeconds = payload.eta_seconds;
  }

  const direct = readCoordPair(payload);
  const riderPair =
    readCoordPair(payload.rider_location) ??
    readCoordPair(payload.location) ??
    (event.event === 'rider_location' ? direct : undefined);
  if (riderPair) {
    out.riderLat = riderPair.lat;
    out.riderLng = riderPair.lng;
  }

  const restaurantPair = readCoordPair(payload.restaurant_location) ?? readCoordPair(payload.pickup);
  if (restaurantPair) {
    out.restaurantLat = restaurantPair.lat;
    out.restaurantLng = restaurantPair.lng;
  }

  const destPair =
    readCoordPair(payload.delivery_location) ??
    readCoordPair(payload.destination) ??
    (toFiniteNumber(payload.delivery_lat) !== undefined &&
    toFiniteNumber(payload.delivery_lng) !== undefined
      ? {
          lat: payload.delivery_lat as number,
          lng: payload.delivery_lng as number,
        }
      : undefined);
  if (destPair) {
    out.destinationLat = destPair.lat;
    out.destinationLng = destPair.lng;
  }

  return out;
}
