import "server-only";
import { Resend } from "resend";
import { formatPrice, SHIPPING_SEK, WITHDRAWAL_DAYS } from "./config";

// Customer-facing wording lives in this file. No em dashes in customer texts.

let resendClient: Resend | undefined;
function resend(): Resend {
  const key = process.env.RESEND_API_KEY;
  if (!key) throw new Error("RESEND_API_KEY is not set");
  resendClient ??= new Resend(key);
  return resendClient;
}

export const ownerEmail = () => process.env.SHOP_OWNER_EMAIL || "mail@ylvalandofflindberg.com";
const fromEmail = () =>
  process.env.SHOP_FROM_EMAIL || "Ylva Landoff Lindberg <orders@ylvalandofflindberg.com>";
const siteUrl = () => (process.env.SITE_URL || "https://ylvalandofflindberg.com").replace(/\/$/, "");

// The seller, as in the terms. Shown at the bottom of every email.
const SELLER =
  "Full Heart Travel, Arts and Culture AB, org. no. 559040-2490, Husarvikstorget 3, 115 47 Stockholm, Sweden";

const escape = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

interface SendInput {
  to: string;
  subject: string;
  html: string;
  text: string;
  idempotencyKey: string; // same key within 24 h sends only once
  replyTo?: string;
}

async function send({ to, subject, html, text, idempotencyKey, replyTo }: SendInput) {
  const { error } = await resend().emails.send(
    {
      from: fromEmail(),
      to,
      replyTo: replyTo ?? ownerEmail(),
      subject,
      html: layout(html),
      text,
    },
    { idempotencyKey }
  );
  if (error) throw new Error(`Resend: ${error.name}: ${error.message}`);
}

const layout = (body: string) => `<!DOCTYPE html>
<html><body style="margin:0;padding:24px;background:#fff;color:#1c1c1c;font-family:Roboto,Helvetica,Arial,sans-serif;font-weight:300;font-size:15px;line-height:1.6">
<div style="max-width:560px">${body}
<p style="margin-top:32px;font-size:13px;color:#555">Ylva Landoff Lindberg<br><a style="color:#1c1c1c" href="${siteUrl()}/shop">ylvalandofflindberg.com/shop</a></p>
<p style="font-size:12px;color:#777">${SELLER}</p>
</div></body></html>`;

// ---------------------------------------------------------------- orders

export interface OrderLine {
  title: string;
  sizeLabel: string;
  borderless: boolean;
  quantity: number;
  unitPrice: number; // SEK
}

export interface OrderSummary {
  orderNumber: string;
  sessionId: string;
  livemode: boolean;
  customerName: string;
  customerEmail: string;
  phone?: string;
  addressLines: string[];
  lines: OrderLine[];
  total: number; // SEK incl. shipping and VAT
}

const lineText = (l: OrderLine) =>
  `${l.quantity} x ${l.title}, ${l.sizeLabel}${l.borderless ? ", borderless" : ", white border"}: ${formatPrice(l.unitPrice * l.quantity)}`;

const linesHtml = (o: OrderSummary) =>
  `<ul style="padding-left:18px">${o.lines.map((l) => `<li>${escape(lineText(l))}</li>`).join("")}` +
  `<li>Shipping: ${formatPrice(SHIPPING_SEK)}</li></ul>` +
  `<p><strong>Total: ${formatPrice(o.total)}</strong> (incl. 25% VAT)</p>`;

const linesText = (o: OrderSummary) =>
  [...o.lines.map(lineText), `Shipping: ${formatPrice(SHIPPING_SEK)}`, `Total: ${formatPrice(o.total)} (incl. 25% VAT)`].join("\n");

const testTag = (o: OrderSummary) => (o.livemode ? "" : "[TEST] ");

export async function sendOrderConfirmation(o: OrderSummary) {
  const withdrawalUrl = `${siteUrl()}/shop/withdrawal`;
  await send({
    to: o.customerEmail,
    subject: `${testTag(o)}Thank you for your order ${o.orderNumber}`,
    idempotencyKey: `order-confirmation/${o.sessionId}`,
    html: `<p>Hi ${escape(o.customerName)},</p>
<p>Thank you for your order. Your print is made to order, and you will get an email with tracking when it has been sent.</p>
<p>Order number: <strong>${o.orderNumber}</strong></p>
${linesHtml(o)}
<p>Shipping to:<br>${o.addressLines.map(escape).join("<br>")}</p>
<p>You can cancel or return your order within ${WITHDRAWAL_DAYS} days from delivery: <a style="color:#1c1c1c" href="${withdrawalUrl}">${withdrawalUrl}</a></p>
<p>Questions? Just reply to this email.</p>
<p>Warm regards,<br>Ylva</p>`,
    text: `Hi ${o.customerName},

Thank you for your order. Your print is made to order, and you will get an email with tracking when it has been sent.

Order number: ${o.orderNumber}

${linesText(o)}

Shipping to:
${o.addressLines.join("\n")}

You can cancel or return your order within ${WITHDRAWAL_DAYS} days from delivery: ${withdrawalUrl}

Questions? Just reply to this email.

Warm regards,
Ylva`,
  });
}

const ownerDetails = (o: OrderSummary) => `Order: ${o.orderNumber}
Stripe session: ${o.sessionId}${o.livemode ? "" : " (test mode)"}
Customer: ${o.customerName}, ${o.customerEmail}${o.phone ? `, ${o.phone}` : ""}

${linesText(o)}

Ship to:
${o.addressLines.join("\n")}`;

const pre = (s: string) => `<pre style="font-family:inherit;white-space:pre-wrap">${escape(s)}</pre>`;

export async function sendOwnerNotification(
  o: OrderSummary,
  gelatoOrderId: string | undefined,
  orderType: "order" | "draft"
) {
  const gelato = gelatoOrderId
    ? orderType === "draft"
      ? `Gelato DRAFT ${gelatoOrderId}: not printed until you approve it in Gelato (GELATO_ORDER_TYPE is not "order", or test mode).`
      : `Gelato order ${gelatoOrderId}: sent to print.`
    : "NOT sent to Gelato, see the separate ACTION NEEDED email.";
  const text = `New order.\n${gelato}\n\n${ownerDetails(o)}`;
  await send({
    to: ownerEmail(),
    replyTo: o.customerEmail,
    subject: `${testTag(o)}New order ${o.orderNumber}: ${formatPrice(o.total)}`,
    idempotencyKey: `owner-notification/${o.sessionId}`,
    html: pre(text),
    text,
  });
}

export interface ManualPrintItem {
  title: string;
  sizeLabel: string;
  quantity: number;
  gelatoProductUid: string;
  printFileUrl: string;
}

// To you only. "failed": the Gelato API call failed, place the order by hand.
// "blocked": a check failed (amount, items, address), so nothing was sent to Gelato;
// look at the payment before printing or refunding. The customer got no confirmation.
export async function sendOrderAlert(
  o: OrderSummary,
  items: ManualPrintItem[],
  reason: string,
  kind: "failed" | "blocked"
) {
  const itemText = items
    .map((i) => `${i.quantity} x ${i.title} ${i.sizeLabel}\n  productUid: ${i.gelatoProductUid}\n  file: ${i.printFileUrl}`)
    .join("\n\n");
  const intro =
    kind === "failed"
      ? `The Gelato order could not be created. The customer has paid and has had the order confirmation.
Place this order by hand in Gelato, with the Stripe session id as order reference.`
      : `This order was NOT sent to Gelato because a safety check failed. The customer has paid and has
had Stripe's receipt, but no order confirmation from us. Check the payment in Stripe, then either
place the order by hand in Gelato or refund it.`;
  const text = `${intro}

Reason: ${reason}

${ownerDetails(o)}

Print items:
${itemText}`;
  await send({
    to: ownerEmail(),
    replyTo: o.customerEmail,
    subject:
      kind === "failed"
        ? `${testTag(o)}ACTION NEEDED: place order ${o.orderNumber} in Gelato by hand`
        : `${testTag(o)}ACTION NEEDED: order ${o.orderNumber} held, check before printing`,
    idempotencyKey: `order-alert/${o.sessionId}`,
    html: pre(text),
    text,
  });
}

// ---------------------------------------------------------------- withdrawal

export interface Withdrawal {
  id: string;
  orderNumber: string;
  name: string;
  email: string;
  items: string;
  receivedAt: string; // formatted, Europe/Stockholm
}

export async function sendWithdrawalEmails(w: Withdrawal) {
  const summary = `Order number: ${w.orderNumber}
Name: ${w.name}
Email: ${w.email}
Items: ${w.items}
Received: ${w.receivedAt}
Reference: ${w.id}`;

  await send({
    to: ownerEmail(),
    replyTo: w.email,
    subject: `Withdrawal: order ${w.orderNumber}`,
    idempotencyKey: `withdrawal-owner/${w.id}`,
    html: pre(`A customer has withdrawn from an order.\n\n${summary}`),
    text: `A customer has withdrawn from an order.\n\n${summary}`,
  });

  await send({
    to: w.email,
    subject: `We have received your withdrawal for order ${w.orderNumber}`,
    idempotencyKey: `withdrawal-customer/${w.id}`,
    html: `<p>Hi ${escape(w.name)},</p>
<p>We received your withdrawal on <strong>${escape(w.receivedAt)}</strong>.</p>
${pre(summary)}
<p>We will email you about how to return the print. You get your money back within 14 days from today, but we may wait until we have received the print or proof that you have sent it back.</p>
<p>Warm regards,<br>Ylva</p>`,
    text: `Hi ${w.name},

We received your withdrawal on ${w.receivedAt}.

${summary}

We will email you about how to return the print. You get your money back within 14 days from today, but we may wait until we have received the print or proof that you have sent it back.

Warm regards,
Ylva`,
  });
}
