import type Stripe from "stripe";
import { CURRENCY, SHIPPING_SEK } from "../../../lib/shop/config";
import { fetchFulfilmentVariants, type FulfilmentVariant } from "../../../lib/shop/content";
import {
  sendOrderAlert,
  sendOrderConfirmation,
  sendOwnerNotification,
  type ManualPrintItem,
  type OrderSummary,
} from "../../../lib/shop/email";
import { createGelatoOrder, findGelatoOrder, splitName } from "../../../lib/shop/gelato";
import {
  PHONE_FIELD_KEY,
  decodeCart,
  gelatoOrderType,
  stripe,
  type CartLine,
} from "../../../lib/shop/stripe";

// The only code that creates Gelato orders.
//
// 1. The Stripe signature is checked on the raw body; anything unsigned gets 400.
// 2. The session is fetched again from the Stripe API and must be paid.
// 3. The items are the cart /api/checkout wrote into the session's metadata.
// 4. Prices, Gelato product UIDs and print-file URLs come from Contentful.
// 5. amount_total must equal the total computed here. If not, or anything else is
//    off, no Gelato order is made and you get an "ACTION NEEDED" email instead.
//
// Retries are safe. Progress is kept in the PaymentIntent's metadata:
//   gelatoOrderId      the Gelato order exists
//   gelato=failed      the Gelato API call failed
//   gelato=blocked     a check failed (amount, items, address)
//   alertSent=1        the "ACTION NEEDED" email has gone out
//   emailsSent=1       confirmation and notification have gone out
// Failed or blocked orders are never retried automatically, so an order you place by
// hand is not doubled. Gelato is also searched for the session id before creating.

export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const signature = request.headers.get("stripe-signature");
  if (!secret || !signature) return new Response("Missing signature", { status: 400 });

  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(await request.text(), signature, secret);
  } catch {
    return new Response("Invalid signature", { status: 400 });
  }

  // Card payments arrive paid in checkout.session.completed. Swish and other delayed
  // methods arrive unpaid there and paid in async_payment_succeeded. Both go through
  // the same path, which checks the payment status against the API.
  if (
    event.type !== "checkout.session.completed" &&
    event.type !== "checkout.session.async_payment_succeeded"
  ) {
    return new Response("Ignored", { status: 200 }); // verified, just not ours
  }

  try {
    await fulfil(event.data.object.id, event.livemode);
    return new Response("OK", { status: 200 });
  } catch (error) {
    // Stripe retries on non-2xx; every step below is safe to repeat
    console.error("[stripe-webhook]", event.id, error instanceof Error ? error.message : error);
    return new Response("Fulfilment failed", { status: 500 });
  }
}

class OrderCheckError extends Error {}

async function fulfil(sessionId: string, livemode: boolean) {
  const session = await stripe().checkout.sessions.retrieve(sessionId, { expand: ["payment_intent"] });
  if (session.payment_status !== "paid") {
    // Swish not confirmed yet: async_payment_succeeded comes later
    console.info("[stripe-webhook] Session not paid yet, waiting", session.id, session.payment_status);
    return;
  }
  const paymentIntent = session.payment_intent as Stripe.PaymentIntent | null;
  if (!paymentIntent) throw new Error(`Session ${session.id} has no PaymentIntent`);

  const progress = paymentIntent.metadata;
  const settled = Boolean(progress.gelatoOrderId) || progress.gelato === "failed" || progress.gelato === "blocked";
  const alertDone = Boolean(progress.gelatoOrderId) || progress.alertSent === "1";
  if (settled && alertDone && progress.emailsSent === "1") return;

  const setProgress = (metadata: Record<string, string>) =>
    stripe().paymentIntents.update(paymentIntent.id, { metadata });

  const cart = decodeCart(session.metadata) ?? [];
  const variants = await fetchFulfilmentVariants(cart.map((l) => l.variantId));
  const order = summarize(session, livemode, cart, variants);
  const printItems: ManualPrintItem[] = cart.map((line) => {
    const v = variants.get(line.variantId);
    return {
      title: v?.productTitle ?? `Unknown variant ${line.variantId}`,
      sizeLabel: v?.sizeLabel ?? "",
      quantity: line.quantity,
      gelatoProductUid: v?.gelatoProductUid ?? "",
      printFileUrl: v?.printFileUrl ?? "",
    };
  });

  let gelatoOrderId: string | undefined = progress.gelatoOrderId || undefined;
  let blocked = progress.gelato === "blocked";

  if (!settled) {
    try {
      checkOrder(session, cart, variants);
      gelatoOrderId = await findGelatoOrder(session.id);
      if (!gelatoOrderId) {
        const address = session.collected_information!.shipping_details!;
        gelatoOrderId = await createGelatoOrder({
          orderType: gelatoOrderType(livemode),
          orderReferenceId: session.id,
          customerReferenceId: order.customerEmail,
          shippingAddress: {
            ...splitName(address.name),
            addressLine1: address.address.line1 ?? "",
            addressLine2: address.address.line2 ?? undefined,
            city: address.address.city ?? "",
            postCode: address.address.postal_code ?? "",
            state: address.address.state ?? undefined,
            country: address.address.country ?? "",
            email: order.customerEmail,
            phone: order.phone,
          },
          items: cart.map((line, index) => {
            const v = variants.get(line.variantId)!;
            return {
              itemReferenceId: `${order.orderNumber}-${index + 1}`,
              productUid: v.gelatoProductUid,
              fileUrl: v.printFileUrl,
              quantity: line.quantity,
            };
          }),
        });
      }
      await setProgress({ gelatoOrderId });
    } catch (error) {
      blocked = error instanceof OrderCheckError;
      const reason = error instanceof Error ? error.message : String(error);
      const body = error instanceof Error && "body" in error ? ` ${String(error.body)}` : "";
      console.error(
        "[stripe-webhook]",
        blocked ? "Order check failed" : "Gelato order failed",
        session.id,
        reason + body
      );
      await setProgress({ gelato: blocked ? "blocked" : "failed" });
      await sendOrderAlert(order, printItems, reason + body, blocked ? "blocked" : "failed");
      await setProgress({ alertSent: "1" });
    }
  } else if (!alertDone) {
    // An earlier attempt failed before the alert went out
    await sendOrderAlert(order, printItems, "See the logs of the earlier attempt", blocked ? "blocked" : "failed");
    await setProgress({ alertSent: "1" });
  }

  // A blocked order needs your decision first, so the customer only has Stripe's
  // receipt for now. A Gelato API failure is not the customer's problem, so they
  // still get the confirmation.
  if (!blocked) {
    await sendOrderConfirmation(order);
    await sendOwnerNotification(order, gelatoOrderId, gelatoOrderType(livemode));
  }
  await setProgress({ emailsSent: "1" });
}

// Throws OrderCheckError if the session does not match what was sold.
function checkOrder(
  session: Stripe.Checkout.Session,
  cart: CartLine[],
  variants: Map<string, FulfilmentVariant>
) {
  if (cart.length === 0) throw new OrderCheckError("No cart in the session metadata");
  const missing = cart.filter((l) => !variants.has(l.variantId)).map((l) => l.variantId);
  if (missing.length) {
    throw new OrderCheckError(
      `Not found in Contentful, or no print file or product UID: ${missing.join(", ")}`
    );
  }
  if (session.currency !== CURRENCY) {
    throw new OrderCheckError(`Currency is ${session.currency}, expected ${CURRENCY}`);
  }
  const expected =
    (cart.reduce((sum, l) => sum + variants.get(l.variantId)!.price * l.quantity, 0) + SHIPPING_SEK) * 100;
  if (session.amount_total !== expected) {
    throw new OrderCheckError(
      `Amount paid ${(session.amount_total ?? 0) / 100} kr does not match the expected ${expected / 100} kr ` +
        "(current Contentful prices plus shipping). A price may have changed during checkout."
    );
  }
  const address = session.collected_information?.shipping_details;
  if (!address?.address.line1 || !address.address.country) {
    throw new OrderCheckError("The session has no complete shipping address");
  }
}

function summarize(
  session: Stripe.Checkout.Session,
  livemode: boolean,
  cart: CartLine[],
  variants: Map<string, FulfilmentVariant>
): OrderSummary {
  const shipping = session.collected_information?.shipping_details;
  const a = shipping?.address;
  const phone = session.custom_fields?.find((f) => f.key === PHONE_FIELD_KEY)?.text?.value?.trim();
  return {
    orderNumber: session.metadata?.orderNumber ?? session.id,
    sessionId: session.id,
    livemode,
    customerName: shipping?.name ?? session.customer_details?.name ?? "",
    customerEmail: session.customer_details?.email ?? "",
    phone: phone || undefined,
    addressLines: [
      shipping?.name,
      a?.line1,
      a?.line2,
      [a?.postal_code, a?.city].filter(Boolean).join(" "),
      a?.state,
      a?.country,
    ].filter((line): line is string => Boolean(line)),
    lines: cart.map((line) => {
      const v = variants.get(line.variantId);
      return {
        title: v?.productTitle ?? `Unknown variant ${line.variantId}`,
        sizeLabel: v?.sizeLabel ?? "",
        borderless: v?.borderless ?? false,
        quantity: line.quantity,
        unitPrice: v?.price ?? 0,
      };
    }),
    total: (session.amount_total ?? 0) / 100,
  };
}
