import {beforeEach, describe, expect, it, vi} from 'vitest';
import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {AppProvider} from '../../../app/AppContext';
import {OrderDetailView} from '../OrderDetailView';

describe('OrderDetailView status update & 409 conflict handling', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it('requires confirmation and refetches + explains on 409 conflict', async () => {
    const fetchMock = vi
      .fn()
      // Initial GET /api/orders/ord_42
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({id: 'ord_42', status: 'PLACED', total: 24.5, rider_id: null, eta_seconds: null}),
          {status: 200, headers: {'content-type': 'application/json'}},
        ),
      )
      // POST /api/orders/ord_42/status -> 409 Conflict
      .mockResolvedValueOnce(
        new Response(JSON.stringify({detail: 'Order already accepted.'}), {
          status: 409,
          headers: {'content-type': 'application/json'},
        }),
      )
      // Automatic refetch after 409 -> ACCEPTED
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({id: 'ord_42', status: 'ACCEPTED', total: 24.5, rider_id: 'rdr_7', eta_seconds: 600}),
          {status: 200, headers: {'content-type': 'application/json'}},
        ),
      );
    vi.stubGlobal('fetch', fetchMock);

    const queryClient = new QueryClient({defaultOptions: {queries: {retry: false}}});
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <AppProvider>
            <OrderDetailView orderId="ord_42" />
          </AppProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('PLACED')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', {name: /Update status/i}));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', {name: /Set to ACCEPTED/i}));

    await waitFor(() => {
      expect(screen.getByText(/Order already accepted\./i)).toBeInTheDocument();
      expect(screen.getByText(/Current server status is now ACCEPTED/i)).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
