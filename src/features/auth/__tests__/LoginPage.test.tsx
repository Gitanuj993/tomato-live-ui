import {beforeEach, describe, expect, it, vi} from 'vitest';
import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {AppProvider} from '../../../app/AppContext';
import {LoginPage} from '../LoginPage';
import {clearAuthSession} from '../../../services/tokenStore';

describe('LoginPage auth flow', () => {
  beforeEach(() => {
    clearAuthSession();
    window.localStorage.clear();
    window.sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it('submits credentials, stores token in sessionStorage only, and navigates to returnTo', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_token: 'jwt_test_abc123',
            token_type: 'bearer',
            role: 'customer',
          }),
          {status: 200, headers: {'content-type': 'application/json'}},
        ),
      ),
    );

    const queryClient = new QueryClient({defaultOptions: {queries: {retry: false}}});
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/login?returnTo=/orders']}>
          <AppProvider>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/orders" element={<div>Orders Destination</div>} />
            </Routes>
          </AppProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    fireEvent.change(screen.getByLabelText(/Email/i), {target: {value: 'ops@tomato.test'}});
    fireEvent.change(screen.getByLabelText(/Password/i), {target: {value: 'secret123'}});
    fireEvent.click(screen.getByRole('button', {name: /Sign in/i}));

    await waitFor(() => {
      expect(screen.getByText('Orders Destination')).toBeInTheDocument();
    });

    expect(window.sessionStorage.getItem('tomato_live.session_token')).toBe('jwt_test_abc123');
    expect(window.sessionStorage.getItem('tomato_live.session_role')).toBe('customer');
    // Never store tokens in localStorage
    expect(window.localStorage.getItem('tomato_live.session_token')).toBeNull();
  });
});
