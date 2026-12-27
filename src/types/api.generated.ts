/**
 * This file was auto-generated directly from openapi.json.
 * Do not edit manually. Regenerate with: npm run gen:api
 */

export interface paths {
  "/health": {
    get: {
      responses: {
        200: { content: { 'application/json': unknown } };
      };
    };
  };
  "/": {
    get: {
      responses: {
        200: { content: { 'application/json': unknown } };
      };
    };
  };
  "/ready": {
    get: {
      responses: {
        200: { content: { 'application/json': unknown } };
      };
    };
  };
  "/api/auth/login": {
    post: {
      requestBody: {
        content: {
          'application/json': components['schemas']['LoginRequest'];
        };
      };
      responses: {
        200: { content: { 'application/json': components['schemas']['TokenResponse'] } };
        422: { content: { 'application/json': components['schemas']['HTTPValidationError'] } };
      };
    };
  };
  "/api/orders": {
    post: {
      parameters: {
        header: {
          "Idempotency-Key": string;
        };
      };
      requestBody: {
        content: {
          'application/json': components['schemas']['CreateOrderRequest'];
        };
      };
      responses: {
        201: { content: { 'application/json': components['schemas']['OrderResponse'] } };
        422: { content: { 'application/json': components['schemas']['HTTPValidationError'] } };
      };
    };
  };
  "/api/orders/{order_id}/status": {
    post: {
      parameters: {
        path: {
          "order_id": string;
        };
      };
      requestBody: {
        content: {
          'application/json': components['schemas']['StatusUpdateRequest'];
        };
      };
      responses: {
        200: { content: { 'application/json': components['schemas']['OrderResponse'] } };
        422: { content: { 'application/json': components['schemas']['HTTPValidationError'] } };
      };
    };
  };
  "/api/orders/{order_id}": {
    get: {
      parameters: {
        path: {
          "order_id": string;
        };
      };
      responses: {
        200: { content: { 'application/json': components['schemas']['OrderResponse'] } };
        422: { content: { 'application/json': components['schemas']['HTTPValidationError'] } };
      };
    };
  };
  "/api/orders/{order_id}/track": {
    get: {
      parameters: {
        path: {
          "order_id": string;
        };
      };
      responses: {
        200: { content: { 'application/json': unknown } };
        422: { content: { 'application/json': components['schemas']['HTTPValidationError'] } };
      };
    };
  };
  "/api/riders/{rider_id}/location": {
    post: {
      parameters: {
        path: {
          "rider_id": string;
        };
      };
      requestBody: {
        content: {
          'application/json': components['schemas']['LocationPing'];
        };
      };
      responses: {
        204: { content?: never };
        422: { content: { 'application/json': components['schemas']['HTTPValidationError'] } };
      };
    };
  };
  "/api/riders/{rider_id}/offers": {
    get: {
      parameters: {
        path: {
          "rider_id": string;
        };
      };
      responses: {
        200: { content: { 'application/json': components['schemas']['OffersResponse'] } };
        422: { content: { 'application/json': components['schemas']['HTTPValidationError'] } };
      };
    };
  };
  "/api/riders/{rider_id}/offers/{offer_id}/accept": {
    post: {
      parameters: {
        path: {
          "rider_id": string;
          "offer_id": string;
        };
      };
      responses: {
        200: { content: { 'application/json': components['schemas']['AcceptResponse'] } };
        422: { content: { 'application/json': components['schemas']['HTTPValidationError'] } };
      };
    };
  };
  "/api/payments/webhook": {
    post: {
      parameters: {
        header: {
          "X-Signature": string;
        };
      };
      requestBody: {
        content: {
          'application/json': components['schemas']['WebhookEvent'];
        };
      };
      responses: {
        200: { content: { 'application/json': unknown } };
        422: { content: { 'application/json': components['schemas']['HTTPValidationError'] } };
      };
    };
  };
  "/api/support/ask": {
    post: {
      requestBody: {
        content: {
          'application/json': components['schemas']['AskRequest'];
        };
      };
      responses: {
        200: { content: { 'application/json': components['schemas']['AskResponse'] } };
        422: { content: { 'application/json': components['schemas']['HTTPValidationError'] } };
      };
    };
  };
  "/api/eval/actors": {
    post: {
      requestBody: {
        content: {
          'application/json': components['schemas']['ActorsRequest'];
        };
      };
      responses: {
        200: { content: { 'application/json': components['schemas']['ActorsResponse'] } };
        422: { content: { 'application/json': components['schemas']['HTTPValidationError'] } };
      };
    };
  };
}

export interface components {
  schemas: {
    AcceptResponse: {
      offer_id: string;
      order_id: string;
      status: string;
    };
    ActorsRequest: {
      riders: number;
      restaurants: number;
      customers: number;
      near: components['schemas']['LatLng'];
      rider_capacity?: number;
    };
    ActorsResponse: {
      riders: components['schemas']['RiderActor'][];
      restaurants: components['schemas']['TokenActor'][];
      customers: components['schemas']['TokenActor'][];
    };
    AskRequest: {
      question: string;
      order_id?: string | null;
    };
    AskResponse: {
      answer: string;
      order_id?: string | null;
      delay_reason?: string | null;
    };
    CreateOrderRequest: {
      restaurant_id: string;
      items: components['schemas']['OrderItem'][];
      delivery_lat: number;
      delivery_lng: number;
    };
    HTTPValidationError: {
      detail?: components['schemas']['ValidationError'][];
    };
    LatLng: {
      lat: number;
      lng: number;
    };
    LocationPing: {
      lat: number;
      lng: number;
    };
    LoginRequest: {
      email: string;
      password: string;
    };
    Offer: {
      offer_id: string;
      order_id: string;
    };
    OffersResponse: {
      offers: components['schemas']['Offer'][];
    };
    OrderItem: {
      name: string;
      quantity: number;
      unit_price: number;
    };
    OrderResponse: {
      id: string;
      status: components['schemas']['OrderStatus'];
      total: number;
      rider_id?: string | null;
      eta_seconds?: number | null;
    };
    OrderStatus: "PLACED" | "ACCEPTED" | "READY" | "PICKED_UP" | "DELIVERED" | "CANCELLED";
    PaymentData: {
      order_id: string;
      amount: number;
    };
    RiderActor: {
      id: string;
      token: string;
      capacity: number;
    };
    StatusUpdateRequest: {
      status: components['schemas']['OrderStatus'];
    };
    TokenActor: {
      id: string;
      token: string;
    };
    TokenResponse: {
      access_token: string;
      token_type?: string;
      role: string;
    };
    ValidationError: {
      loc: (string | number)[];
      msg: string;
      type: string;
      input?: unknown;
      ctx?: Record<string, unknown>;
    };
    WebhookEvent: {
      id: string;
      type: "payment.succeeded";
      data: components['schemas']['PaymentData'];
    };
  };
}
