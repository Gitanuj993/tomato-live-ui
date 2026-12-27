import {beforeEach, describe, expect, it, vi} from 'vitest';
import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {AppProvider} from '../../../app/AppContext';
import {RidersPage} from '../RidersPage';

describe('RidersPage offer acceptance', () => {
  beforeEach(() => {
    window.localStorage.setItem(
      'tomato_live.tracked_riders.v1',
      JSON.stringify([{id: 'rdr_10', addedAt: new Date().toISOString(), source: 'manual'}]),
    );
    window.sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it('lists offers and requires confirmation before accepting', async () => {
    const fetchMock = vi
      .fn()
      // Initial list offers
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({offers: [{offer_id: 'off_99', order_id: 'ord_500'}]}),
          {status: 200, headers: {'content-type': 'application/json'}},
        ),
      )
      // Accept offer
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({offer_id: 'off_99', order_id: 'ord_500', status: 'ACCEPTED'}),
          {status: 200, headers: {'content-type': 'application/json'}},
        ),
      )
      // Refetch offers after accept
      .mockResolvedValueOnce(
        new Response(JSON.stringify({offers: []}), {
          status: 200,
          headers: {'content-type': 'application/json'},
        }),
      );
    vi.stubGlobal('fetch', fetchMock);

    const queryClient = new QueryClient({defaultOptions: {queries: {retry: false}}});
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/riders?rider=rdr_10']}>
          <AppProvider>
            <RidersPage />
          </AppProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Offer: off_99/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', {name: /Accept offer/i}));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    const dialogButtons = screen.getAllByRole('button', {name: /Accept offer/i});
    fireEvent.click(dialogButtons[dialogButtons.length - 1]);

    await waitFor(() => {
      expect(screen.getByText(/Accepted in this session/i)).toBeInTheDocument();
      expect(screen.getByText(/off_99 · ord_500/i)).toBeInTheDocument();
    });
  });
});
