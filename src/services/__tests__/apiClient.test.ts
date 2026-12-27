import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {TomatoApiClient} from '../apiClient';
import {ApiError} from '../errors';
import {createSseParser} from '../sseClient';

describe('TomatoApiClient', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('attaches bearer token and resolves base URL', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({id: 'ord_1', status: 'PLACED', total: 12}), {
        status: 200,
        headers: {'content-type': 'application/json'},
      }),
    );

    const client = new TomatoApiClient({
      getBaseUrl: () => 'http://localhost:8000',
      getToken: () => 'jwt_secret_token',
    });

    const data = await client.request<{id: string}>('/api/orders/ord_1');
    expect(data.id).toBe('ord_1');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('http://localhost:8000/api/orders/ord_1');
    expect(init.headers.Authorization).toBe('Bearer jwt_secret_token');
  });

  it('blocks writes when Demo Mode is active without calling fetch', async () => {
    const client = new TomatoApiClient({
      isDemoMode: () => true,
    });

    await expect(
      client.request('/api/orders', {method: 'POST', body: {}}),
    ).rejects.toMatchObject({kind: 'demo_blocked'});
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('invokes onUnauthorized on 401 responses and never retries writes', async () => {
    const onUnauthorized = vi.fn();
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({detail: 'Invalid token'}), {
        status: 401,
        headers: {'content-type': 'application/json'},
      }),
    );

    const client = new TomatoApiClient({onUnauthorized});
    await expect(
      client.request('/api/orders/ord_1/status', {method: 'POST', body: {status: 'READY'}}),
    ).rejects.toMatchObject({kind: 'unauthorized', status: 401});

    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('extracts FastAPI 422 validation field errors', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          detail: [
            {
              loc: ['body', 'delivery_lat'],
              msg: 'Input should be less than or equal to 90',
              type: 'less_than_equal',
            },
          ],
        }),
        {status: 422, headers: {'content-type': 'application/json'}},
      ),
    );

    const client = new TomatoApiClient();
    try {
      await client.request('/api/orders', {method: 'POST', body: {}});
      expect.fail('Expected 422 ApiError');
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      const apiErr = err as ApiError;
      expect(apiErr.kind).toBe('validation');
      expect(apiErr.fieldErrors).toEqual([
        {
          field: 'delivery_lat',
          message: 'Input should be less than or equal to 90',
          type: 'less_than_equal',
        },
      ]);
    }
  });

  it('normalizes 409 conflict and network errors', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({detail: 'Invalid transition'}), {
        status: 409,
        headers: {'content-type': 'application/json'},
      }),
    );

    const client = new TomatoApiClient();
    await expect(
      client.request('/api/orders/ord_1/status', {method: 'POST', body: {status: 'DELIVERED'}}),
    ).rejects.toMatchObject({kind: 'conflict', status: 409});

    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await expect(client.request('/health')).rejects.toMatchObject({kind: 'network'});
  });
});

describe('SSE parser', () => {
  it('parses named SSE frames split across chunks', () => {
    const events: Array<{event: string; data: string}> = [];
    const parser = createSseParser((event, data) => events.push({event, data}));

    parser.push('event: rider_loc');
    parser.push('ation\ndata: {"lat":37.78,');
    parser.push('"lng":-122.41}\n\n: keepalive\n\nevent: eta\ndata: {"eta_seconds":300}\n\n');
    parser.end();

    expect(events).toEqual([
      {event: 'rider_location', data: '{"lat":37.78,"lng":-122.41}'},
      {event: 'eta', data: '{"eta_seconds":300}'},
    ]);
  });
});
