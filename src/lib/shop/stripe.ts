import "server-only";
import { randomInt } from "node:crypto";
import Stripe from "stripe";
import { VAT_PERCENT } from "./config";

let stripeClient: Stripe | undefined;

export function stripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set");
  stripeClient ??= new Stripe(key);
  return stripeClient;
}

// Tag for the tax rate this shop creates, so it is found again on the next request.
const TAX_RATE_TAG = "ylva-print-shop-vat";
let vatRateId: Promise<string> | undefined;

// The inclusive 25% Swedish VAT rate, created in Stripe on first use (test and live
// mode each get their own). Prices already include VAT; the rate only makes the
// receipt show "incl. VAT".
export function vatTaxRateId(): Promise<string> {
  vatRateId ??= (async () => {
    for await (const rate of stripe().taxRates.list({ active: true, inclusive: true, limit: 100 })) {
      if (rate.metadata?.tag === TAX_RATE_TAG && rate.percentage === VAT_PERCENT) return rate.id;
    }
    const rate = await stripe().taxRates.create({
      display_name: "VAT",
      description: "Swedish VAT (moms) 25%, included in the price",
      jurisdiction: "SE",
      country: "SE",
      percentage: VAT_PERCENT,
      inclusive: true,
      tax_type: "vat",
      metadata: { tag: TAX_RATE_TAG },
    });
    return rate.id;
  })().catch((error) => {
    vatRateId = undefined; // try again on the next request
    throw error;
  });
  return vatRateId;
}

// Payment methods Checkout may show: a filter on the methods enabled in the Stripe
// Dashboard. Set STRIPE_PAYMENT_METHODS=card,swish once Swish is enabled there.
export function paymentMethodTypes(): Stripe.Checkout.SessionCreateParams.AllowedPaymentMethodType[] {
  const raw = process.env.STRIPE_PAYMENT_METHODS || "card";
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean) as Stripe.Checkout.SessionCreateParams.AllowedPaymentMethodType[];
}

// Short order number customers can read and type, e.g. YL-7K3QF2.
const ORDER_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function newOrderNumber(): string {
  let code = "";
  for (let i = 0; i < 6; i++) code += ORDER_ALPHABET[randomInt(ORDER_ALPHABET.length)];
  return `YL-${code}`;
}

export const PHONE_FIELD_KEY = "phone";

// ---------------------------------------------------------------- cart in metadata
// /api/checkout writes the validated cart into the Checkout Session's metadata. The
// webhook reads the order from there, never from line items or the browser.
// Format: "variantId*quantity,variantId*quantity", split over keys cart_0, cart_1, ...
// because Stripe allows at most 500 characters per metadata value.

export interface CartLine {
  variantId: string;
  quantity: number;
}

const CART_KEY = "cart_";
const CHUNK = 480;
const VARIANT_ID = /^[A-Za-z0-9._-]{1,64}$/;

export function encodeCart(lines: CartLine[]): Record<string, string> {
  const encoded = lines.map((l) => `${l.variantId}*${l.quantity}`).join(",");
  const metadata: Record<string, string> = {};
  for (let i = 0; i * CHUNK < encoded.length; i++) {
    metadata[`${CART_KEY}${i}`] = encoded.slice(i * CHUNK, (i + 1) * CHUNK);
  }
  return metadata;
}

// Returns undefined if the metadata is missing or malformed.
export function decodeCart(metadata: Record<string, string> | null | undefined): CartLine[] | undefined {
  if (!metadata) return undefined;
  let encoded = "";
  for (let i = 0; metadata[`${CART_KEY}${i}`] !== undefined; i++) encoded += metadata[`${CART_KEY}${i}`];
  if (!encoded) return undefined;
  const lines: CartLine[] = [];
  for (const part of encoded.split(",")) {
    const [variantId, qty] = part.split("*");
    const quantity = Number(qty);
    if (!VARIANT_ID.test(variantId ?? "") || !Number.isInteger(quantity) || quantity < 1) return undefined;
    lines.push({ variantId, quantity });
  }
  return lines;
}

// "draft" unless GELATO_ORDER_TYPE=order AND the payment is live. Test-mode payments
// always become drafts, so nothing is printed while testing.
export function gelatoOrderType(livemode: boolean): "order" | "draft" {
  return livemode && process.env.GELATO_ORDER_TYPE === "order" ? "order" : "draft";
}
