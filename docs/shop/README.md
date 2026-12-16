# Print shop: setup, testing and launch

The shop lives at `/shop`. Products come from Contentful, payment is Stripe
Checkout, printing is Gelato, emails are Resend.

## How an order flows

1. The cart is kept in the browser (localStorage): variant ids and quantities only.
2. "Go to checkout" posts the cart to `/api/checkout`. The server reads prices from
   Contentful, adds shipping (79 kr) as its own line, attaches the inclusive 25%
   VAT rate, gives the order a number (`YL-XXXXXX`) and sends the customer to
   Stripe Checkout.
3. Stripe calls `/api/stripe-webhook` when the payment is done. The webhook:
   - fetches the session again from Stripe and requires it to be paid (Swish
     arrives later, through `checkout.session.async_payment_succeeded`),
   - reads the items from the session metadata written by `/api/checkout`, and
     prices, Gelato UIDs and print files from Contentful,
   - checks that the amount paid equals the server's total. If any check fails,
     nothing goes to Gelato and you get an "ACTION NEEDED: order held" email,
   - creates one Gelato order with all prints (`orderReferenceId` = Stripe session
     id). It is a **draft** unless `GELATO_ORDER_TYPE=order` and the payment is
     live, so nothing is printed while testing,
   - emails the customer a confirmation and you a notification,
   - records its progress on the PaymentIntent, so Stripe's retries never create a
     second Gelato order or send emails twice.
4. If Gelato fails, you get an email "ACTION NEEDED: place order ... by hand" with
   everything needed (product UIDs, print file URLs, address). The webhook does
   not retry Gelato on its own after that, so it never doubles a hand-placed order.

The withdrawal form at `/shop/withdrawal` emails you and sends the customer a
confirmation with the time it was received.

## Files

| What | Where |
|---|---|
| Content types (migration) | `scripts/contentful/migrations/001-shop.cjs` |
| Works, sizes, prices, Gelato UIDs | `scripts/shop/works.ts` |
| Upload script | `scripts/shop/upload.ts` |
| Resend DNS records | `scripts/shop/resend-dns.ts` |
| Shop settings (shipping, countries) | `src/lib/shop/config.ts` |
| Email wording | `src/lib/shop/email.ts` |
| Checkout / webhook / withdrawal | `src/app/api/*/route.ts` |
| Old Shopify URL redirects | `next.config.js`, `shop-redirects.json` |
| Policy corrections to review | `docs/shop/policy-corrections.md` |

## One-time setup

1. **Environment.** Copy the names from `.env.example` into `.env.local` and fill
   them in. Use Stripe **test** keys locally.
2. **Content types:** `npm run shop:migrate`. This creates `shopVariant`,
   `shopProduct` and `shopPage`. It does nothing if they already exist.
3. **Content.** Put the two folders in `~/Documents/shop-upload/` (`gelato-jpg`
   and `shop-bilder`), then:
   ```
   npm run shop:upload -- --dry-run   # shows what would be created, and warnings
   npm run shop:upload                # creates and publishes it
   ```
   Products are created with **Active = off**. The script is safe to rerun: it
   skips anything that exists. It also writes `shop-redirects.json`; commit that
   file.
4. **Review.** Set `SHOP_SHOW_INACTIVE=true` in `.env.local` to see inactive
   products locally. Turn Active on in Contentful for each product when it looks
   right.
5. **Policies.** Apply the corrections in `docs/shop/policy-corrections.md` in
   Contentful.
6. **Resend.** Add `RESEND_API_KEY` to `.env.local`, then
   `npm run shop:resend-dns -- --create`. It adds the domain to Resend (EU region)
   and prints the DNS records as Netlify API commands. Run those with your own
   Netlify token. Resend's records go on subdomains (`send.`,
   `resend._domainkey.`), so they do not touch the email you already have on
   `mail@`.

## Testing the whole flow locally

Nothing is printed and no real money moves: Stripe is in test mode, and test-mode
orders become Gelato **drafts**.

1. Install the Stripe CLI and log in: `stripe login`.
2. In one terminal:
   ```
   stripe listen --forward-to localhost:3000/api/stripe-webhook
   ```
   Copy the `whsec_...` it prints into `STRIPE_WEBHOOK_SECRET` in `.env.local`.
   It stays the same between runs of `stripe listen`.
3. In another terminal: `npm run dev`, then open http://localhost:3000/shop.
4. Add two different sizes to the cart and check out. Use test card
   `4242 4242 4242 4242`, any future date, any CVC, and an address in an EU
   country. Fill in the optional phone field once to test it.
5. Check:
   - the `stripe listen` terminal shows `checkout.session.completed` and `[200]`,
   - the success page shows the order number and the cart is empty,
   - Gelato dashboard > Orders: a **draft** order with the Stripe session id
     (`cs_test_...`) as reference, the right products, files and address,
   - two emails: the confirmation to the address you used, and "[TEST] New order"
     to `SHOP_OWNER_EMAIL`,
   - Stripe Dashboard (test) > the payment: metadata `gelatoOrderId` and
     `emailsSent=1`, and the receipt shows VAT included.
6. **Retries do not double anything.** Copy the event id (`evt_...`) from the
   `stripe listen` output and run `stripe events resend evt_...`. Expected: `[200]`,
   no second Gelato order, no new emails.
7. **Gelato failure.** Set `GELATO_API_KEY=wrong` in `.env.local`, restart
   `npm run dev`, and place another test order. Expected: the "ACTION NEEDED"
   email, and the customer confirmation still goes out. Restore the key.
8. **Prices come from the server.** In the browser console:
   ```js
   fetch("/api/checkout", {method: "POST", headers: {"Content-Type": "application/json"},
     body: JSON.stringify({items: [{variantId: "fake", quantity: 1}]})}).then(r => r.json())
   ```
   Expected: "no longer available", status 409. Any price field you add is ignored.
9. **Swish** (once enabled in the Stripe Dashboard): set
   `STRIPE_PAYMENT_METHODS=card,swish`, restart, and choose Swish in Checkout. Test
   mode shows a page where you approve or fail the payment.
10. **Withdrawal.** Fill in `/shop/withdrawal`, confirm, and check both emails and
    the timestamp.

Delete the Gelato drafts afterwards if you like. Drafts are never produced.

## Going live

- [ ] Stripe account activated, in the name of Full Heart Travel, Arts and Culture AB
- [ ] Netlify environment variables: everything in `.env.example` except
      `CONTENTFUL_MANAGEMENT_TOKEN`, with **live** Stripe keys,
      `SITE_URL=https://ylvalandofflindberg.com`, `SHOP_SHOW_INACTIVE` unset
- [ ] Stripe Dashboard > Developers > Webhooks: add the endpoint
      `https://ylvalandofflindberg.com/api/stripe-webhook` with the events
      `checkout.session.completed` and `checkout.session.async_payment_succeeded`.
      Put its signing secret in Netlify as `STRIPE_WEBHOOK_SECRET`.
- [ ] Stripe Dashboard > Settings > Customer emails: "Successful payments" on (the
      receipt)
- [ ] Swish enabled in Stripe, then `STRIPE_PAYMENT_METHODS=card,swish`
- [ ] Resend domain verified
- [ ] Products set to Active in Contentful
- [ ] After the first real orders look right as Gelato drafts, set
      `GELATO_ORDER_TYPE=order` on Netlify and redeploy
- [ ] Optional: a Netlify rate-limit rule for `/api/checkout` and `/api/withdrawal`
      (the built-in limit is per function instance)
- [ ] Policies corrected
- [ ] One real order with your own card, then refund it in Stripe and cancel it
      in Gelato
- [ ] When Shopify closes: point `shop.ylvalandofflindberg.com` to Netlify and add
      it as a domain alias on the site. The redirects in `next.config.js` take
      over from there.

## Changing things later

- **Prices** are on each variant in Contentful. New ones apply to the next checkout.
- **Shipping price and countries:** `src/lib/shop/config.ts`.
- **New work:** add it to `WORKS` in `scripts/shop/works.ts`, put the files in
  the folders and run `npm run shop:upload` again. Existing content is not touched.
