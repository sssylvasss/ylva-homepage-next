// Shop settings shared by server and client code. No secrets here.

export const CURRENCY = "sek";
export const SHIPPING_SEK = 79; // flat, per order, incl. VAT
export const VAT_PERCENT = 25;
export const MAX_QUANTITY = 10; // per line in the cart
export const MAX_CART_LINES = 20;
export const WITHDRAWAL_DAYS = 14;

// Sweden and the other EU member states
export const SHIPPING_COUNTRIES = [
  "SE", "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR",
  "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES",
] as const;

export const formatPrice = (sek: number) =>
  `${new Intl.NumberFormat("sv-SE").format(sek)} kr`;

// Policy pages, in footer order. Slugs match the shopPage entries.
export const POLICY_LINKS = [
  { slug: "terms", label: "Terms" },
  { slug: "shipping", label: "Shipping" },
  { slug: "returns", label: "Returns" },
  { slug: "privacy", label: "Privacy" },
  { slug: "contact", label: "Contact" },
] as const;
