import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import type Stripe from "stripe";
import {
  CURRENCY,
  MAX_CART_LINES,
  MAX_QUANTITY,
  SHIPPING_COUNTRIES,
  SHIPPING_SEK,
} from "../../../lib/shop/config";
import { fetchOrderVariants } from "../../../lib/shop/content";
import { clientIp, rateLimit, readJson, tooManyRequests } from "../../../lib/shop/requestGuards";
import {
  PHONE_FIELD_KEY,
  encodeCart,
  newOrderNumber,
  paymentMethodTypes,
  stripe,
  vatTaxRateId,
} from "../../../lib/shop/stripe";

// Only variant ids and quantities come from the browser. Prices and names are read
// from Contentful here. The validated cart is stored in the session's metadata, and
// that is what the webhook fulfils.
const CartSchema = z.object({
  items: z
    .array(
      z.object({
        variantId: z.string().regex(/^[A-Za-z0-9._-]{1,64}$/),
        quantity: z.number().int().min(1).max(MAX_QUANTITY),
      })
    )
    .min(1)
    .max(MAX_CART_LINES),
});

const MAX_BODY_BYTES = 4096;

export async function POST(request: NextRequest) {
  const limited = rateLimit(`checkout:${clientIp(request)}`, 10, 10 * 60 * 1000);
  if (!limited.ok) return tooManyRequests(limited.retryAfterSeconds);

  const parsed = CartSchema.safeParse(await readJson(request, MAX_BODY_BYTES));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid cart" }, { status: 400 });
  }

  // Same variant twice becomes one line
  const quantities = new Map<string, number>();
  for (const { variantId, quantity } of parsed.data.items) {
    quantities.set(variantId, Math.min(MAX_QUANTITY, (quantities.get(variantId) ?? 0) + quantity));
  }

  try {
    const variants = await fetchOrderVariants();
    const unknown = Array.from(quantities.keys()).filter((id) => !variants.has(id));
    if (unknown.length) {
      // The browser removes these from the cart and asks the customer to try again
      return NextResponse.json(
        { error: "Some prints in your cart are no longer available.", unavailable: unknown },
        { status: 409 }
      );
    }

    const taxRate = await vatTaxRateId();
    const orderNumber = newOrderNumber();
    const origin = (process.env.SITE_URL || request.nextUrl.origin).replace(/\/$/, "");
    const cart = Array.from(quantities, ([variantId, quantity]) => ({ variantId, quantity }));

    const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = cart.map(({ variantId, quantity }) => {
      const v = variants.get(variantId)!;
      return {
        quantity,
        tax_rates: [taxRate],
        price_data: {
          currency: CURRENCY,
          unit_amount: v.price * 100,
          product_data: {
            name: v.productTitle,
            description: `Art print, ${v.sizeLabel}, ${v.borderless ? "borderless" : "white border"}. Shipped unframed.`,
          },
        },
      };
    });

    // Shipping as its own line, so the VAT rate applies to it too
    // (Checkout shipping rates do not take manual tax rates).
    lineItems.push({
      quantity: 1,
      tax_rates: [taxRate],
      price_data: {
        currency: CURRENCY,
        unit_amount: SHIPPING_SEK * 100,
        product_data: { name: "Shipping", description: "Flat rate per order, Sweden and EU" },
      },
    });

    const session = await stripe().checkout.sessions.create({
      mode: "payment",
      ui_mode: "hosted_page",
      locale: "en",
      currency: CURRENCY,
      allowed_payment_method_types: paymentMethodTypes(),
      line_items: lineItems,
      shipping_address_collection: { allowed_countries: [...SHIPPING_COUNTRIES] },
      custom_fields: [
        {
          key: PHONE_FIELD_KEY,
          label: { type: "custom", custom: "Phone (optional, for delivery)" },
          type: "text",
          optional: true,
          text: { maximum_length: 20 },
        },
      ],
      client_reference_id: orderNumber,
      metadata: { orderNumber, ...encodeCart(cart) },
      payment_intent_data: {
        description: `Order ${orderNumber}`,
        metadata: { orderNumber },
      },
      success_url: `${origin}/shop/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/shop/cart`,
    });

    if (!session.url) throw new Error("Stripe returned no Checkout URL");
    return NextResponse.json({ url: session.url });
  } catch (error) {
    console.error("[checkout]", error instanceof Error ? error.message : error);
    return NextResponse.json(
      { error: "Checkout could not be started. Please try again in a moment." },
      { status: 500 }
    );
  }
}
