/**
 * Session-scoped bearer token storage.
 *
 * Security trade-off:
 * The Tomato Live OpenAPI v0.1.0 backend uses HTTPBearer JWT tokens and does
 * not specify an httpOnly cookie login contract. Tokens are kept primarily in
 * memory and mirrored to `sessionStorage` so reloads within the same browser
 * tab keep the session alive. `localStorage` is NEVER used.
 *
 * Because `sessionStorage` is readable by same-origin JavaScript, it carries
 * higher XSS exposure than an `httpOnly; Secure; SameSite` cookie. If the
 * backend adds cookie-based auth in the future, prefer cookies over JS storage.
 */

const TOKEN_STORAGE_KEY = 'tomato_live.session_token';
const ROLE_STORAGE_KEY = 'tomato_live.session_role';
const EMAIL_STORAGE_KEY = 'tomato_live.session_email';

export interface AuthSession {
  token: string;
  role: string | null;
  email: string | null;
  source: 'login' | 'manual';
}

let inMemorySession: AuthSession | null = null;

function readSessionStorage(key: string): string | null {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return null;
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeSessionStorage(key: string, value: string | null): void {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return;
    if (value === null) {
      window.sessionStorage.removeItem(key);
    } else {
      window.sessionStorage.setItem(key, value);
    }
  } catch {
    // Ignore storage quota or privacy-mode errors.
  }
}

export function loadAuthSession(): AuthSession | null {
  if (inMemorySession) return inMemorySession;
  const token = readSessionStorage(TOKEN_STORAGE_KEY);
  if (!token) return null;
  inMemorySession = {
    token,
    role: readSessionStorage(ROLE_STORAGE_KEY),
    email: readSessionStorage(EMAIL_STORAGE_KEY),
    source: readSessionStorage(ROLE_STORAGE_KEY) ? 'login' : 'manual',
  };
  return inMemorySession;
}

export function getAccessToken(): string | null {
  return loadAuthSession()?.token ?? null;
}

export function saveAuthSession(session: AuthSession): void {
  inMemorySession = session;
  writeSessionStorage(TOKEN_STORAGE_KEY, session.token);
  writeSessionStorage(ROLE_STORAGE_KEY, session.role);
  writeSessionStorage(EMAIL_STORAGE_KEY, session.email);
}

export function clearAuthSession(): void {
  inMemorySession = null;
  writeSessionStorage(TOKEN_STORAGE_KEY, null);
  writeSessionStorage(ROLE_STORAGE_KEY, null);
  writeSessionStorage(EMAIL_STORAGE_KEY, null);
}
