import React, {createContext, useCallback, useContext, useEffect, useMemo, useRef, useState} from 'react';
import {useQueryClient} from '@tanstack/react-query';
import {DEMO_ORDER_EVENTS, DEMO_ORDERS, DEMO_RIDERS} from '../demo/fixtures';
import {DEFAULT_API_BASE_URL, IS_DEV} from '../lib/env';
import {generateUuid} from '../lib/utils';
import {apiClient} from '../services/apiClient';
import {getRepositories, type RepositoryBundle} from '../services/repositories';
import {
  clearAuthSession,
  loadAuthSession,
  saveAuthSession,
  type AuthSession,
} from '../services/tokenStore';
import {
  clearTrackedOrders,
  clearTrackedRiders,
  loadTrackedOrders,
  loadTrackedRiders,
  removeTrackedOrder,
  removeTrackedRider,
  upsertTrackedOrder,
  upsertTrackedRider,
} from '../services/trackedRegistry';
import type {
  AppSettings,
  LocalOrderCreationMeta,
  ObservedOrderEvent,
  OrderResponse,
  SessionAcceptedOffer,
  SessionNotification,
  SupportMessage,
  ThemeMode,
  TrackedOrderEntry,
  TrackedRiderEntry,
} from '../types/domain';

const SETTINGS_KEY = 'tomato_live.settings.v1';

export interface ToastItem {
  id: string;
  tone: 'info' | 'success' | 'warning' | 'danger';
  title: string;
  description?: string;
}

const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
  demoMode: false,
  apiBaseUrlOverride: '',
  trackingStaleMs: 15_000,
  pollingFallbackMs: 5_000,
};

function loadInitialSettings(): AppSettings {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return DEFAULT_SETTINGS;
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      theme: parsed.theme === 'dark' || parsed.theme === 'system' ? parsed.theme : 'light',
      demoMode: Boolean(parsed.demoMode),
      apiBaseUrlOverride: IS_DEV && typeof parsed.apiBaseUrlOverride === 'string' ? parsed.apiBaseUrlOverride : '',
      trackingStaleMs:
        typeof parsed.trackingStaleMs === 'number' && parsed.trackingStaleMs >= 5_000
          ? parsed.trackingStaleMs
          : DEFAULT_SETTINGS.trackingStaleMs,
      pollingFallbackMs:
        typeof parsed.pollingFallbackMs === 'number' && parsed.pollingFallbackMs >= 2_000
          ? parsed.pollingFallbackMs
          : DEFAULT_SETTINGS.pollingFallbackMs,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function saveSettings(settings: AppSettings): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors.
  }
}

function applyThemeClass(theme: ThemeMode): void {
  if (typeof document === 'undefined') return;
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  const shouldDark = theme === 'dark' || (theme === 'system' && prefersDark);
  document.documentElement.classList.toggle('dark', shouldDark);
}

interface AppContextValue {
  settings: AppSettings;
  updateSettings: (partial: Partial<AppSettings>) => void;
  effectiveApiBaseUrl: string;
  repos: RepositoryBundle;

  authSession: AuthSession | null;
  setLoginSession: (token: string, role: string, email: string) => void;
  setManualToken: (token: string) => void;
  logout: (options?: {silent?: boolean}) => void;
  onUnauthorizedHandlerRef: React.MutableRefObject<((url: string) => void) | null>;

  trackedOrders: TrackedOrderEntry[];
  recordOrder: (entry: {
    id: string;
    source?: TrackedOrderEntry['source'];
    localCreationMeta?: LocalOrderCreationMeta;
    lastSnapshot?: OrderResponse;
    lastFetchedAt?: string;
  }) => void;
  forgetOrder: (orderId: string) => void;
  clearAllTrackedOrders: () => void;

  trackedRiders: TrackedRiderEntry[];
  recordRider: (entry: {
    id: string;
    source?: TrackedRiderEntry['source'];
    lastKnownLocation?: TrackedRiderEntry['lastKnownLocation'];
    lastOffersFetchedAt?: string;
  }) => void;
  forgetRider: (riderId: string) => void;
  clearAllTrackedRiders: () => void;

  observedEvents: ObservedOrderEvent[];
  addObservedEvent: (event: Omit<ObservedOrderEvent, 'id' | 'timestamp'> & {timestamp?: string}) => void;

  acceptedOffers: SessionAcceptedOffer[];
  recordAcceptedOffer: (offer: Omit<SessionAcceptedOffer, 'acceptedAt'>) => void;

  supportMessages: SupportMessage[];
  setSupportMessages: React.Dispatch<React.SetStateAction<SupportMessage[]>>;

  notifications: SessionNotification[];
  pushNotification: (n: Omit<SessionNotification, 'id' | 'timestamp' | 'read'>) => void;
  markAllNotificationsRead: () => void;
  clearNotifications: () => void;

  toasts: ToastItem[];
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({children}: {children: React.ReactNode}) {
  const queryClient = useQueryClient();
  const [settings, setSettings] = useState<AppSettings>(() => loadInitialSettings());
  const [authSession, setAuthSession] = useState<AuthSession | null>(() => loadAuthSession());
  const [liveTrackedOrders, setLiveTrackedOrders] = useState<TrackedOrderEntry[]>(() => loadTrackedOrders());
  const [liveTrackedRiders, setLiveTrackedRiders] = useState<TrackedRiderEntry[]>(() => loadTrackedRiders());
  const [observedEvents, setObservedEvents] = useState<ObservedOrderEvent[]>([]);
  const [acceptedOffers, setAcceptedOffers] = useState<SessionAcceptedOffer[]>([]);
  const [supportMessages, setSupportMessages] = useState<SupportMessage[]>([]);
  const [notifications, setNotifications] = useState<SessionNotification[]>([]);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const onUnauthorizedHandlerRef = useRef<((url: string) => void) | null>(null);

  const effectiveApiBaseUrl = useMemo(() => {
    if (IS_DEV && settings.apiBaseUrlOverride.trim()) {
      return settings.apiBaseUrlOverride.trim().replace(/\/+$/, '');
    }
    return DEFAULT_API_BASE_URL;
  }, [settings.apiBaseUrlOverride]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((toast: Omit<ToastItem, 'id'>) => {
    const id = generateUuid();
    setToasts((prev) => [...prev.slice(-4), {...toast, id}]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const pushNotification = useCallback((n: Omit<SessionNotification, 'id' | 'timestamp' | 'read'>) => {
    setNotifications((prev) => [
      {...n, id: generateUuid(), timestamp: new Date().toISOString(), read: false},
      ...prev.slice(0, 49),
    ]);
  }, []);

  const logout = useCallback(
    (options?: {silent?: boolean}) => {
      clearAuthSession();
      setAuthSession(null);
      queryClient.clear();
      if (!options?.silent) {
        pushToast({
          tone: 'info',
          title: 'Signed out',
          description: 'Session token and cached server data have been cleared.',
        });
      }
    },
    [pushToast, queryClient],
  );

  // Sync theme to documentElement + listen for system theme changes
  useEffect(() => {
    applyThemeClass(settings.theme);
    if (settings.theme !== 'system' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const listener = () => applyThemeClass('system');
    mq.addEventListener('change', listener);
    return () => mq.removeEventListener('change', listener);
  }, [settings.theme]);

  // Keep single API client synced with active settings & token
  useEffect(() => {
    apiClient.configure({
      getBaseUrl: () => effectiveApiBaseUrl,
      getToken: () => authSession?.token ?? null,
      isDemoMode: () => settings.demoMode,
      onUnauthorized: (url) => {
        if (onUnauthorizedHandlerRef.current) {
          onUnauthorizedHandlerRef.current(url);
        } else {
          logout({silent: true});
          pushToast({
            tone: 'warning',
            title: 'Session expired (401)',
            description: 'Your bearer token was cleared. Sign in or update your token in Settings.',
          });
        }
      },
    });
  }, [authSession?.token, effectiveApiBaseUrl, logout, pushToast, settings.demoMode]);

  const updateSettings = useCallback(
    (partial: Partial<AppSettings>) => {
      setSettings((prev) => {
        const next: AppSettings = {
          ...prev,
          ...partial,
          apiBaseUrlOverride:
            IS_DEV && partial.apiBaseUrlOverride !== undefined
              ? partial.apiBaseUrlOverride
              : prev.apiBaseUrlOverride,
        };
        saveSettings(next);
        if (
          partial.apiBaseUrlOverride !== undefined &&
          partial.apiBaseUrlOverride !== prev.apiBaseUrlOverride
        ) {
          queryClient.clear();
        }
        if (partial.demoMode !== undefined && partial.demoMode !== prev.demoMode) {
          queryClient.clear();
        }
        return next;
      });
    },
    [queryClient],
  );

  const setLoginSession = useCallback(
    (token: string, role: string, email: string) => {
      const next: AuthSession = {token, role, email, source: 'login'};
      saveAuthSession(next);
      setAuthSession(next);
      queryClient.invalidateQueries();
      pushNotification({
        tone: 'success',
        title: 'Authenticated',
        message: `Signed in as ${email} (${role}).`,
      });
    },
    [pushNotification, queryClient],
  );

  const setManualToken = useCallback(
    (token: string) => {
      const trimmed = token.trim();
      if (!trimmed) {
        logout();
        return;
      }
      const next: AuthSession = {token: trimmed, role: null, email: null, source: 'manual'};
      saveAuthSession(next);
      setAuthSession(next);
      queryClient.invalidateQueries();
      pushToast({
        tone: 'success',
        title: 'Bearer token saved',
        description: 'Stored in memory and sessionStorage for this tab only.',
      });
    },
    [logout, pushToast, queryClient],
  );

  const recordOrder = useCallback(
    (entry: {
      id: string;
      source?: TrackedOrderEntry['source'];
      localCreationMeta?: LocalOrderCreationMeta;
      lastSnapshot?: OrderResponse;
      lastFetchedAt?: string;
    }) => {
      if (settings.demoMode) return;
      const updated = upsertTrackedOrder(entry);
      setLiveTrackedOrders(updated);
    },
    [settings.demoMode],
  );

  const forgetOrder = useCallback(
    (orderId: string) => {
      if (settings.demoMode) return;
      setLiveTrackedOrders(removeTrackedOrder(orderId));
    },
    [settings.demoMode],
  );

  const clearAllTrackedOrders = useCallback(() => {
    if (settings.demoMode) return;
    clearTrackedOrders();
    setLiveTrackedOrders([]);
  }, [settings.demoMode]);

  const recordRider = useCallback(
    (entry: {
      id: string;
      source?: TrackedRiderEntry['source'];
      lastKnownLocation?: TrackedRiderEntry['lastKnownLocation'];
      lastOffersFetchedAt?: string;
    }) => {
      if (settings.demoMode) return;
      const updated = upsertTrackedRider(entry);
      setLiveTrackedRiders(updated);
    },
    [settings.demoMode],
  );

  const forgetRider = useCallback(
    (riderId: string) => {
      if (settings.demoMode) return;
      setLiveTrackedRiders(removeTrackedRider(riderId));
    },
    [settings.demoMode],
  );

  const clearAllTrackedRiders = useCallback(() => {
    if (settings.demoMode) return;
    clearTrackedRiders();
    setLiveTrackedRiders([]);
  }, [settings.demoMode]);

  const addObservedEvent = useCallback(
    (event: Omit<ObservedOrderEvent, 'id' | 'timestamp'> & {timestamp?: string}) => {
      setObservedEvents((prev) => [
        {
          ...event,
          id: generateUuid(),
          timestamp: event.timestamp ?? new Date().toISOString(),
        },
        ...prev.slice(0, 199),
      ]);
    },
    [],
  );

  const recordAcceptedOffer = useCallback((offer: Omit<SessionAcceptedOffer, 'acceptedAt'>) => {
    setAcceptedOffers((prev) => [
      {...offer, acceptedAt: new Date().toISOString()},
      ...prev,
    ]);
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({...n, read: true})));
  }, []);

  const clearNotifications = useCallback(() => {
    setNotifications([]);
  }, []);

  const repos = useMemo(() => getRepositories(settings.demoMode), [settings.demoMode]);
  const trackedOrders = settings.demoMode ? DEMO_ORDERS : liveTrackedOrders;
  const trackedRiders = settings.demoMode ? DEMO_RIDERS : liveTrackedRiders;
  const effectiveObservedEvents = settings.demoMode ? DEMO_ORDER_EVENTS : observedEvents;

  const value = useMemo<AppContextValue>(
    () => ({
      settings,
      updateSettings,
      effectiveApiBaseUrl,
      repos,
      authSession,
      setLoginSession,
      setManualToken,
      logout,
      onUnauthorizedHandlerRef,
      trackedOrders,
      recordOrder,
      forgetOrder,
      clearAllTrackedOrders,
      trackedRiders,
      recordRider,
      forgetRider,
      clearAllTrackedRiders,
      observedEvents: effectiveObservedEvents,
      addObservedEvent,
      acceptedOffers,
      recordAcceptedOffer,
      supportMessages,
      setSupportMessages,
      notifications,
      pushNotification,
      markAllNotificationsRead,
      clearNotifications,
      toasts,
      pushToast,
      dismissToast,
    }),
    [
      settings,
      updateSettings,
      effectiveApiBaseUrl,
      repos,
      authSession,
      setLoginSession,
      setManualToken,
      logout,
      trackedOrders,
      recordOrder,
      forgetOrder,
      clearAllTrackedOrders,
      trackedRiders,
      recordRider,
      forgetRider,
      clearAllTrackedRiders,
      effectiveObservedEvents,
      addObservedEvent,
      acceptedOffers,
      recordAcceptedOffer,
      supportMessages,
      notifications,
      pushNotification,
      markAllNotificationsRead,
      clearNotifications,
      toasts,
      pushToast,
      dismissToast,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider.');
  }
  return ctx;
}
