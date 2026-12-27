# Tomato Live

Internal operations console for food order dispatch, rider offers, live SSE delivery tracking, support queries, payment webhook inspection, and API health monitoring on top of the **Tomato Live v0.1.0** backend (`openapi.json`).

## Getting Started

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables (copy `.env.example` to `.env`):
   - `VITE_API_BASE_URL` — Leave empty in local development to route requests through the Vite dev proxy (avoids CORS). Set to your deployed backend origin in production.
   - `VITE_DEV_PROXY_TARGET` — Upstream backend URL for Vite dev proxy (default: `http://127.0.0.1:8000`).
3. Regenerate API types from `openapi.json` whenever the spec changes:
   ```bash
   npm run gen:api
   ```
4. Run development server, checks, tests, and production build:
   ```bash
   npm run dev
   npm run typecheck
   npm run lint
   npm test
   npm run build
   ```

> **Note on `gen:api`:** `openapi-typescript` is included in `package.json`, and `scripts/generate-api-types.mjs` provides a deterministic generator compatible with TypeScript 7 so `src/types/api.generated.ts` stays strictly synchronized with `openapi.json`.

## OpenAPI Discrepancies & Known Backend Limitations

Where the original frontend brief and `openapi.json` v0.1.0 disagree, **the OpenAPI specification wins**:

- **No list or aggregate endpoints:** There are no endpoints to list all orders, list all riders, read payment history, fetch dashboard totals, read notifications, or read a user profile. Views display only records **tracked in this browser** (local ID registry) and show `Not available` or `—` where the backend exposes no data.
- **6-state `OrderStatus` enum:** `PLACED`, `ACCEPTED`, `READY`, `PICKED_UP`, `DELIVERED`, `CANCELLED` (no `FAILED` or 10-state workflow). Allowed transitions are not defined in OpenAPI; the backend enforces transitions and `409` responses trigger an automatic refetch and explanation.
- **Minimal `OrderResponse`:** Returns `{ id, status, total, rider_id?, eta_seconds? }` only (no currency code, customer, restaurant, items, timestamp, payment status, or history). Creation inputs are stored separately as clearly labeled **local creation metadata** only for orders created in this browser.
- **SSE Live Tracking:** `GET /api/orders/{order_id}/track` is a Server-Sent Events stream (`snapshot`, `status`, `rider_location`, `eta`) with an untyped `{}` OpenAPI schema. The client parses frames defensively, pauses when the tab is hidden, stops on terminal states (`DELIVERED`, `CANCELLED`), backs off exponentially on reconnect, and never simulates movement. An optional polling fallback (`GET /api/orders/{order_id}`) is provided.
- **Required headers:** `POST /api/orders` requires `Idempotency-Key` (`minLength: 1`) and `HTTPBearer`; `POST /api/payments/webhook` requires `X-Signature` and `type: "payment.succeeded"`. No webhook secrets or signing logic are placed in frontend code.
- **Development-only writes:** Write controls in Payments (webhook tester), Riders (location ping), and API & System Health (including `POST /api/eval/actors`) require confirmation and are automatically disabled in production builds.

## Authentication & Security Trade-Off

- Authentication is optional to enter the console and declared via `HTTPBearer` on `/api/orders`, `/api/orders/{order_id}`, and `/api/orders/{order_id}/status`.
- Because OpenAPI v0.1.0 does not define an `httpOnly` cookie login flow, bearer tokens are stored in memory and mirrored to `sessionStorage` so reloads within the same browser tab keep working. **`localStorage` is never used for tokens.**
- **XSS trade-off:** `sessionStorage` is accessible to same-origin JavaScript and therefore has higher XSS exposure than an `httpOnly; Secure; SameSite` cookie. Tokens and cached queries are cleared immediately on logout or `401`.

## Demo Mode

Demo Mode is **off by default** and can be toggled only in **Settings**. When enabled, it switches repository bindings to isolated read-only fixtures (`src/demo/fixtures.ts`), renders a persistent `DEMO DATA` banner, blocks all write requests, and never activates automatically when a live request fails.
