import React, {Suspense} from 'react';
import {BrowserRouter, Navigate, Route, Routes} from 'react-router-dom';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {AppProvider} from './app/AppContext';
import {AppLayout} from './app/Layout';
import {Skeleton} from './components/Primitives';

const OverviewPage = React.lazy(() =>
  import('./features/overview/OverviewPage').then((m) => ({default: m.OverviewPage})),
);
const OrdersPage = React.lazy(() =>
  import('./features/orders/OrdersPage').then((m) => ({default: m.OrdersPage})),
);
const OrderDetailPage = React.lazy(() =>
  import('./features/orders/OrderDetailPage').then((m) => ({default: m.OrderDetailPage})),
);
const TrackingPage = React.lazy(() =>
  import('./features/tracking/TrackingPage').then((m) => ({default: m.TrackingPage})),
);
const RidersPage = React.lazy(() =>
  import('./features/riders/RidersPage').then((m) => ({default: m.RidersPage})),
);
const PaymentsPage = React.lazy(() =>
  import('./features/payments/PaymentsPage').then((m) => ({default: m.PaymentsPage})),
);
const SupportPage = React.lazy(() =>
  import('./features/support/SupportPage').then((m) => ({default: m.SupportPage})),
);
const SystemPage = React.lazy(() =>
  import('./features/system/SystemPage').then((m) => ({default: m.SystemPage})),
);
const SettingsPage = React.lazy(() =>
  import('./features/settings/SettingsPage').then((m) => ({default: m.SettingsPage})),
);
const LoginPage = React.lazy(() =>
  import('./features/auth/LoginPage').then((m) => ({default: m.LoginPage})),
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 10_000,
      refetchOnWindowFocus: false,
      retry: false,
    },
    mutations: {
      // Never retry writes automatically.
      retry: false,
    },
  },
});

function RouteFallback() {
  return (
    <div className="flex flex-col gap-4 py-2">
      <Skeleton className="h-12 w-64" />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AppProvider>
          <AppLayout>
            <Suspense fallback={<RouteFallback />}>
              <Routes>
                <Route path="/" element={<OverviewPage />} />
                <Route path="/orders" element={<OrdersPage />} />
                <Route path="/orders/:orderId" element={<OrderDetailPage />} />
                <Route path="/tracking" element={<TrackingPage />} />
                <Route path="/riders" element={<RidersPage />} />
                <Route path="/payments" element={<PaymentsPage />} />
                <Route path="/support" element={<SupportPage />} />
                <Route path="/system" element={<SystemPage />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </AppLayout>
        </AppProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
