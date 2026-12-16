# Policy corrections for the new shop (draft for review)

The upload script imports the Shopify policies into Contentful as they are
(`shopPage` entries). These are the changes needed once the shop runs on
Stripe, Gelato, Resend, Netlify and Contentful. Paste the approved text into the
entries in Contentful. No em dashes are used anywhere below.

Items marked **Check** are facts I could not confirm from here.

---

## Terms of Service (`terms`)

**§3 Prices and payment.** Replace the whole section:

> All prices are in Swedish kronor (SEK) and include 25% VAT. Shipping is a flat
> 79 kr per order to Sweden and the rest of the EU, however many prints you order.
> Payment is handled by Stripe. You can pay by card or Swish.

Until Swish is turned on in Stripe, end with "You can pay by card." instead.

**§5 Production and delivery.** The delivery times are probably too short, see
"Delivery times" below. Change them to the same figures as the shipping page.

**§6 Right of withdrawal.** Replace the first two sentences:

> You have 14 days from delivery to change your mind. Tell us within that time
> through the form "Cancel or return an order", linked at the bottom of every page,
> or by email. Then return the print within 14 days.

The rest of §6 can stay.

---

## Returns and Refunds (`returns`)

Shopify's customer accounts ("Your orders") no longer exist. Replace the
paragraph that starts "Tell us within 14 days. Withdraw directly in the shop"
with:

> Tell us within 14 days. Use the form
> [Cancel or return an order](/shop/withdrawal), or email us at
> mail@ylvalandofflindberg.com with your order number (it starts with YL-). You
> get a confirmation by email with the date and time we received it.
>
> Send the print back to us within 14 days after that. Pack it the way it came,
> in its tube or flat packaging, so it is not damaged on the way.

Also check that a paragraph break survived between "withdrawal form." and "Send
the print back"; in the Shopify text the two sentences run together.

---

## Shipping (`shipping`)

**Shipping cost.** Replace:

> Shipping is a flat 79 kr per order to Sweden and the rest of the EU, however
> many prints you order. Prices are in SEK. If your card is in another currency,
> your bank converts the amount.

**Delivery times.** **Check.** The page promises 3–5 business days in Sweden.
A Gelato price quote for a Stockholm address (16 Dec 2026) gave these estimates:

| Gelato method | Price | Estimate |
|---|---|---|
| UPS Standard Tariff (cheapest, the default) | 73.90 kr | 11–21 days |
| DHL Economy Select | 350.72 kr | 6–7 days |
| UPS Express Saver | 389.24 kr | 2–5 days |

Check the real delivery times on your Shopify orders from Gelato. If they were
faster, keep the text. If not, either change the text or pick a faster shipping
method in the webhook (79 kr does not cover express).

---

## Privacy Policy (`privacy`)

The current text is Shopify's generic policy: accounts, marketing, text messages,
Shopify as a joint controller. None of that applies any more. Suggested
replacement, to be checked:

> **Privacy Policy**
>
> Last updated: [date you publish]
>
> **Who is responsible**
> Full Heart Travel, Arts and Culture AB (org. no. 559040-2490), Husarvikstorget 3,
> 115 47 Stockholm, Sweden, is the data controller for personal data collected in
> this shop. Questions: mail@ylvalandofflindberg.com.
>
> **What we collect and why**
> When you order, we collect your name, shipping address, email address, your phone
> number if you give it, what you bought and whether the payment went through. We
> use this to make and send your print, to confirm your order, and to handle
> returns and complaints. The legal basis is our contract with you.
>
> We keep order and payment records for seven years, as the Swedish Accounting Act
> (bokföringslagen) requires. The legal basis is a legal obligation.
>
> If you withdraw from an order or email us, we use what you write to handle your
> case.
>
> We do not use your data for marketing, and we do not send newsletters.
>
> You enter your card details at Stripe. We never see or store your full card
> number.
>
> **Cookies and local storage**
> The shop keeps your cart in your browser's local storage, on your own device. We
> do not use analytics or advertising cookies. Stripe sets cookies on its payment
> page, for the payment and to prevent fraud.
>
> **Who we share data with**
> - Stripe (payments and fraud prevention): your name, email, address and payment
>   details.
> - Gelato (prints and ships your order): your name, shipping address, email and
>   phone number. Gelato passes them on to the carrier that delivers your parcel.
> - Resend (sends our order emails): your name, email address and order details.
> - Netlify (hosts this website): technical data such as IP addresses in server
>   logs.
> - Contentful (stores the shop's texts and images): no customer data.
>
> Resend and Netlify are based in the USA. Transfers there are covered by the
> EU-US Data Privacy Framework or the European Commission's Standard Contractual
> Clauses.
>
> **How long we keep your data**
> Order details: for as long as you can make a complaint about your print (three
> years under Swedish consumer law), and order and payment records for seven years
> for bookkeeping. Messages and withdrawals: as long as needed to handle your case,
> at most three years.
>
> **Your rights**
> You can ask to see the data we hold about you, have it corrected or deleted,
> restrict or object to how we use it, and get a copy of it. Email
> mail@ylvalandofflindberg.com. If you think we handle your data wrongly, you can
> complain to the Swedish Authority for Privacy Protection (IMY), imy.se.

**Check before publishing:**
- That the site has no analytics or tracking scripts. None are in the code today.
- Whether Resend and Netlify rely on the Data Privacy Framework, Standard
  Contractual Clauses or both. Their data processing agreements say which.
- Accept the data processing agreements (DPAs) of Stripe, Gelato, Resend and
  Netlify if you have not already. They are usually in each account's settings.

---

## Contact Information (`contact`)

No change needed.
