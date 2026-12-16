import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { sendWithdrawalEmails } from "../../../lib/shop/email";
import { clientIp, rateLimit, readJson, tooManyRequests } from "../../../lib/shop/requestGuards";

// EU withdrawal function: the customer withdraws from an order, you get an email
// and the customer gets a confirmation with the time it was received.
const WithdrawalSchema = z.object({
  orderNumber: z.string().trim().regex(/^[A-Za-z0-9-]{3,40}$/),
  name: z.string().trim().min(1).max(120),
  email: z.email().max(200),
  items: z.string().trim().min(1).max(1000),
  website: z.string().max(0).optional(), // honeypot, hidden from people
});

export async function POST(request: Request) {
  // Each request sends two emails, one to an address the visitor types in
  const limited = rateLimit(`withdrawal:${clientIp(request)}`, 5, 60 * 60 * 1000);
  if (!limited.ok) return tooManyRequests(limited.retryAfterSeconds);

  const parsed = WithdrawalSchema.safeParse(await readJson(request, 4096));
  if (!parsed.success) {
    return NextResponse.json({ error: "Please fill in all fields." }, { status: 400 });
  }
  const { orderNumber, name, email, items } = parsed.data;

  const receivedAt = `${new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Stockholm",
    dateStyle: "long",
    timeStyle: "short",
  }).format(new Date())} (Swedish time)`;
  const id = randomUUID();

  try {
    await sendWithdrawalEmails({ id, orderNumber: orderNumber.toUpperCase(), name, email, items, receivedAt });
    return NextResponse.json({ receivedAt, id });
  } catch (error) {
    console.error("[withdrawal]", error instanceof Error ? error.message : error);
    return NextResponse.json(
      { error: "Your withdrawal could not be sent. Please email mail@ylvalandofflindberg.com." },
      { status: 500 }
    );
  }
}
