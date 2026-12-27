import {DEFAULT_API_BASE_URL, IS_DEV, REQUEST_TIMEOUT_MS, joinApiUrl} from '../lib/env';
import {ApiError, normalizeFetchError, normalizeHttpError} from './errors';
import {getAccessToken} from './tokenStore';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface RequestOptions {
  method?: HttpMethod;
  headers?: Record<string, string>;
  body?: unknown;
  signal?: AbortSignal;
  timeoutMs?: number;
  /** When true, attaches bearer token if available. Defaults to true. */
  includeAuth?: boolean;
  /** When true, skips the global 401 logout handler (used for login). */
  skipUnauthorizedHandler?: boolean;
  /** When true, rejects if Demo Mode is active (safety guard on writes). */
  isWrite?: boolean;
}

export interface RawApiResponse<T = unknown> {
  status: number;
  ok: boolean;
  headers: Record<string, string>;
  data: T;
  rawText: string;
  latencyMs: number;
  url: string;
}

export interface ApiClientConfig {
  getBaseUrl?: () => string;
  getToken?: () => string | null;
  isDemoMode?: () => boolean;
  onUnauthorized?: (url: string) => void;
  defaultTimeoutMs?: number;
}

const DEFAULT_CONFIG: Required<ApiClientConfig> = {
  getBaseUrl: () => DEFAULT_API_BASE_URL,
  getToken: () => getAccessToken(),
  isDemoMode: () => false,
  onUnauthorized: () => {},
  defaultTimeoutMs: REQUEST_TIMEOUT_MS,
};

function mergeAbortSignals(
  externalSignal: AbortSignal | undefined,
  timeoutMs: number,
): {signal: AbortSignal; cleanup: () => void; didTimeout: () => boolean} {
  const controller = new AbortController();
  let timedOut = false;

  const timer = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const handleExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', handleExternalAbort, {once: true});
    }
  }

  return {
    signal: controller.signal,
    didTimeout: () => timedOut,
    cleanup: () => {
      window.clearTimeout(timer);
      if (externalSignal) {
        externalSignal.removeEventListener('abort', handleExternalAbort);
      }
    },
  };
}

function headersToRecord(headers: Headers): Record<string, string> {
  const record: Record<string, string> = {};
  headers.forEach((value, key) => {
    record[key] = value;
  });
  return record;
}

function parseResponseText(rawText: string, contentType: string | null): unknown {
  if (!rawText) return null;
  const looksJson =
    (contentType && contentType.toLowerCase().includes('application/json')) ||
    rawText.trim().startsWith('{') ||
    rawText.trim().startsWith('[');
  if (!looksJson) return rawText;
  try {
    return JSON.parse(rawText);
  } catch {
    return rawText;
  }
}

export class TomatoApiClient {
  private config: Required<ApiClientConfig>;

  constructor(config?: ApiClientConfig) {
    this.config = {...DEFAULT_CONFIG, ...config};
  }

  configure(partial: ApiClientConfig): void {
    this.config = {...this.config, ...partial};
  }

  resolveUrl(path: string): string {
    const rawBase = this.config.getBaseUrl().trim();
    const safeBase = IS_DEV ? rawBase : DEFAULT_API_BASE_URL;
    return joinApiUrl(safeBase, path);
  }

  getAuthHeaders(includeAuth = true): Record<string, string> {
    if (!includeAuth) return {};
    const token = this.config.getToken();
    return token ? {Authorization: `Bearer ${token}`} : {};
  }

  /**
   * Executes a single HTTP request with timeout, cancellation, and normalized
   * error handling. Never retries automatically.
   */
  async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const res = await this.rawRequest<T>(path, options);
    return res.data;
  }

  async rawRequest<T = unknown>(
    path: string,
    options: RequestOptions = {},
  ): Promise<RawApiResponse<T>> {
    const method = (options.method ?? 'GET').toUpperCase() as HttpMethod;
    const isWrite = options.isWrite ?? method !== 'GET';
    const url = this.resolveUrl(path);

    if (isWrite && this.config.isDemoMode()) {
      throw new ApiError({
        kind: 'demo_blocked',
        message: 'Write requests are disabled while Demo Mode is active.',
        requestUrl: url,
      });
    }

    const headers: Record<string, string> = {
      Accept: 'application/json',
      ...this.getAuthHeaders(options.includeAuth ?? true),
      ...(options.headers ?? {}),
    };

    let serializedBody: string | undefined;
    if (options.body !== undefined && options.body !== null && method !== 'GET') {
      headers['Content-Type'] = headers['Content-Type'] ?? 'application/json';
      serializedBody =
        typeof options.body === 'string' ? options.body : JSON.stringify(options.body);
    }

    const timeoutMs = options.timeoutMs ?? this.config.defaultTimeoutMs;
    const {signal, cleanup, didTimeout} = mergeAbortSignals(options.signal, timeoutMs);
    const start = performance.now();

    try {
      const response = await fetch(url, {
        method,
        headers,
        body: serializedBody,
        signal,
      });

      const latencyMs = Math.round(performance.now() - start);
      const rawText = response.status === 204 ? '' : await response.text();
      const parsed =
        response.status === 204
          ? undefined
          : parseResponseText(rawText, response.headers.get('content-type'));

      if (!response.ok) {
        const apiError = normalizeHttpError(response.status, parsed, url);
        if (response.status === 401 && !options.skipUnauthorizedHandler) {
          this.config.onUnauthorized(url);
        }
        throw apiError;
      }

      return {
        status: response.status,
        ok: true,
        headers: headersToRecord(response.headers),
        data: parsed as T,
        rawText,
        latencyMs,
        url,
      };
    } catch (error) {
      throw normalizeFetchError(error, url, didTimeout());
    } finally {
      cleanup();
    }
  }
}

export const apiClient = new TomatoApiClient();
