import "server-only";

const ORDER_API = "https://order.gelatoapis.com/v4/orders";

export interface GelatoAddress {
  firstName: string;
  lastName: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  postCode: string;
  state?: string;
  country: string; // ISO 3166-1 alpha-2
  email: string;
  phone?: string;
}

export interface GelatoItem {
  itemReferenceId: string;
  productUid: string;
  fileUrl: string;
  quantity: number;
}

export interface GelatoOrderInput {
  orderType: "order" | "draft";
  orderReferenceId: string;
  customerReferenceId: string;
  shippingAddress: GelatoAddress;
  items: GelatoItem[];
}

export class GelatoError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    readonly body?: string
  ) {
    super(message);
    this.name = "GelatoError";
  }
}

async function gelatoFetch<T>(url: string, body: unknown): Promise<T> {
  const key = process.env.GELATO_API_KEY;
  if (!key) throw new GelatoError("GELATO_API_KEY is not set");
  const response = await fetch(url, {
    method: "POST",
    headers: { "X-API-KEY": key, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  const text = await response.text();
  if (!response.ok) {
    throw new GelatoError(`Gelato answered ${response.status}`, response.status, text.slice(0, 2000));
  }
  return JSON.parse(text) as T;
}

// An existing Gelato order with this reference (the Stripe session id), if any.
export async function findGelatoOrder(orderReferenceId: string): Promise<string | undefined> {
  const result = await gelatoFetch<{ orders?: { id: string }[] }>(`${ORDER_API}:search`, {
    orderReferenceIds: [orderReferenceId],
    limit: 1,
  });
  return result.orders?.[0]?.id;
}

export async function createGelatoOrder(input: GelatoOrderInput): Promise<string> {
  const result = await gelatoFetch<{ id: string }>(ORDER_API, {
    orderType: input.orderType,
    orderReferenceId: input.orderReferenceId,
    customerReferenceId: input.customerReferenceId,
    currency: "SEK",
    items: input.items.map((item) => ({
      itemReferenceId: item.itemReferenceId,
      productUid: item.productUid,
      files: [{ type: "default", url: item.fileUrl }],
      quantity: item.quantity,
    })),
    shippingAddress: input.shippingAddress,
  });
  return result.id;
}

// Splits Stripe's single name field into the first and last name Gelato wants.
export function splitName(name: string): { firstName: string; lastName: string } {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return { firstName: parts[0], lastName: parts[0] };
  return { firstName: parts.slice(0, -1).join(" "), lastName: parts[parts.length - 1] };
}
