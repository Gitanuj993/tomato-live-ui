export type ApiErrorKind =
  | 'bad_request'
  | 'unauthorized'
  | 'forbidden'
  | 'not_found'
  | 'conflict'
  | 'validation'
  | 'rate_limited'
  | 'server'
  | 'network'
  | 'cors'
  | 'timeout'
  | 'cancelled'
  | 'demo_blocked'
  | 'unknown';

export interface FieldValidationError {
  field: string;
  message: string;
  type: string;
}

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status: number | null;
  readonly fieldErrors: FieldValidationError[];
  readonly detail: unknown;
  readonly requestUrl: string;

  constructor(options: {
    message: string;
    kind: ApiErrorKind;
    status?: number | null;
    fieldErrors?: FieldValidationError[];
    detail?: unknown;
    requestUrl?: string;
  }) {
    super(options.message);
    this.name = 'ApiError';
    this.kind = options.kind;
    this.status = options.status ?? null;
    this.fieldErrors = options.fieldErrors ?? [];
    this.detail = options.detail;
    this.requestUrl = options.requestUrl ?? '';
  }
}

export function extractFastApiValidationErrors(payload: unknown): FieldValidationError[] {
  if (!payload || typeof payload !== 'object') return [];
  const detail = (payload as {detail?: unknown}).detail;
  if (!Array.isArray(detail)) return [];

  return detail
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const rec = item as {loc?: unknown; msg?: unknown; type?: unknown};
      const locParts = Array.isArray(rec.loc)
        ? rec.loc.filter((part) => part !== 'body' && part !== 'query' && part !== 'path' && part !== 'header')
        : [];
      const field = locParts.map(String).join('.') || 'root';
      const message = typeof rec.msg === 'string' ? rec.msg : 'Invalid value';
      const type = typeof rec.type === 'string' ? rec.type : 'validation_error';
      return {field, message, type};
    })
    .filter((entry): entry is FieldValidationError => entry !== null);
}

export function normalizeHttpError(
  status: number,
  payload: unknown,
  requestUrl: string,
): ApiError {
  const detailMessage = extractDetailMessage(payload);

  if (status === 400) {
    return new ApiError({
      kind: 'bad_request',
      status,
      message: detailMessage ?? 'Bad request. Please verify the submitted values.',
      detail: payload,
      requestUrl,
    });
  }
  if (status === 401) {
    return new ApiError({
      kind: 'unauthorized',
      status,
      message: detailMessage ?? 'Authentication required or bearer token is invalid/expired.',
      detail: payload,
      requestUrl,
    });
  }
  if (status === 403) {
    return new ApiError({
      kind: 'forbidden',
      status,
      message: detailMessage ?? 'You do not have permission to perform this action.',
      detail: payload,
      requestUrl,
    });
  }
  if (status === 404) {
    return new ApiError({
      kind: 'not_found',
      status,
      message: detailMessage ?? 'Requested record or endpoint was not found.',
      detail: payload,
      requestUrl,
    });
  }
  if (status === 409) {
    return new ApiError({
      kind: 'conflict',
      status,
      message:
        detailMessage ??
        'Conflict: the record state changed on the server. Refetching the latest state.',
      detail: payload,
      requestUrl,
    });
  }
  if (status === 422) {
    const fieldErrors = extractFastApiValidationErrors(payload);
    const summary =
      fieldErrors.length > 0
        ? `Validation failed (${fieldErrors.length} ${fieldErrors.length === 1 ? 'field' : 'fields'}).`
        : detailMessage ?? 'Validation failed for the submitted payload.';
    return new ApiError({
      kind: 'validation',
      status,
      message: summary,
      fieldErrors,
      detail: payload,
      requestUrl,
    });
  }
  if (status === 429) {
    return new ApiError({
      kind: 'rate_limited',
      status,
      message: detailMessage ?? 'Too many requests. Please wait a moment and try again.',
      detail: payload,
      requestUrl,
    });
  }
  if (status >= 500) {
    return new ApiError({
      kind: 'server',
      status,
      message: detailMessage ?? `Server error (${status}). The backend failed to process the request.`,
      detail: payload,
      requestUrl,
    });
  }
  return new ApiError({
    kind: 'unknown',
    status,
    message: detailMessage ?? `Request failed with status ${status}.`,
    detail: payload,
    requestUrl,
  });
}

function extractDetailMessage(payload: unknown): string | null {
  if (!payload) return null;
  if (typeof payload === 'string' && payload.trim().length > 0) {
    return payload.trim().slice(0, 240);
  }
  if (typeof payload === 'object') {
    const rec = payload as Record<string, unknown>;
    if (typeof rec.detail === 'string' && rec.detail.trim()) return rec.detail.trim();
    if (typeof rec.message === 'string' && rec.message.trim()) return rec.message.trim();
    if (typeof rec.error === 'string' && rec.error.trim()) return rec.error.trim();
    if (rec.error && typeof rec.error === 'object') {
      const nested = rec.error as Record<string, unknown>;
      if (typeof nested.message === 'string' && nested.message.trim()) {
        return typeof nested.code === 'string'
          ? `${nested.code}: ${nested.message.trim()}`
          : nested.message.trim();
      }
    }
  }
  return null;
}

export function normalizeFetchError(error: unknown, requestUrl: string, timedOut: boolean): ApiError {
  if (error instanceof ApiError) return error;

  if (timedOut) {
    return new ApiError({
      kind: 'timeout',
      message: 'Request timed out. Verify backend reachability and try again.',
      requestUrl,
    });
  }

  if (error instanceof DOMException && error.name === 'AbortError') {
    return new ApiError({
      kind: 'cancelled',
      message: 'Request was cancelled.',
      requestUrl,
    });
  }

  if (error instanceof TypeError) {
    const crossOrigin = isLikelyCrossOrigin(requestUrl);
    if (crossOrigin) {
      return new ApiError({
        kind: 'cors',
        message:
          'Cross-origin request blocked or backend unreachable. Check CORS headers or route through the Vite dev proxy.',
        requestUrl,
      });
    }
    return new ApiError({
      kind: 'network',
      message:
        'Network failure: could not reach the Tomato Live backend. Check VITE_API_BASE_URL or dev proxy target.',
      requestUrl,
    });
  }

  return new ApiError({
    kind: 'unknown',
    message: error instanceof Error ? error.message : 'An unexpected error occurred.',
    requestUrl,
  });
}

function isLikelyCrossOrigin(url: string): boolean {
  if (!url || !/^https?:\/\//i.test(url)) return false;
  if (typeof window === 'undefined') return false;
  try {
    return new URL(url).origin !== window.location.origin;
  } catch {
    return false;
  }
}

export function isApiError(value: unknown): value is ApiError {
  return value instanceof ApiError;
}
