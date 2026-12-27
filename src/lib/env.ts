const APP_ENV_OVERRIDE = import.meta.env.VITE_APP_ENV as string | undefined;

export const IS_DEV =
  APP_ENV_OVERRIDE === 'development'
    ? true
    : APP_ENV_OVERRIDE === 'production'
      ? false
      : import.meta.env.DEV;

export const APP_ENV_LABEL: 'Development' | 'Production' = IS_DEV ? 'Development' : 'Production';

const RENDER_BACKEND_URL = 'https://tomato-live-4odf.onrender.com';

const ENV_BASE_URL = ((import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '')
  .trim()
  .replace(/\/+$/, '');

export const DEFAULT_API_BASE_URL =
  ENV_BASE_URL || (import.meta.env.DEV ? '' : RENDER_BACKEND_URL);

export const DISPLAY_API_TARGET = ENV_BASE_URL || RENDER_BACKEND_URL;

export const REQUEST_TIMEOUT_MS = 45_000;

export const DEFAULT_TRACKING_POLL_MS = 5_000;

export function joinApiUrl(baseUrl: string, path: string): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  if (!baseUrl) return cleanPath;
  return `${baseUrl.replace(/\/+$/, '')}${cleanPath}`;
}
