// What the upload script creates in Contentful: one shop product per work,
// one variant per size. Check this table before running the upload.

export type SizeKey = "30x40" | "50x70" | "60x80" | "70x70" | "70x100";

export interface SizeSpec {
  label: string;
  price: number; // SEK incl. 25% VAT
  borderless: boolean;
  widthMm: number; // portrait; the script swaps for landscape files
  heightMm: number;
}

export const SIZES: Record<SizeKey, SizeSpec> = {
  "30x40": { label: "30 x 40 cm", price: 395, borderless: false, widthMm: 300, heightMm: 400 },
  "50x70": { label: "50 x 70 cm", price: 645, borderless: false, widthMm: 500, heightMm: 700 },
  "60x80": { label: "60 x 80 cm", price: 745, borderless: true, widthMm: 600, heightMm: 800 },
  "70x70": { label: "70 x 70 cm", price: 745, borderless: true, widthMm: 700, heightMm: 700 },
  "70x100": { label: "70 x 100 cm", price: 845, borderless: true, widthMm: 700, heightMm: 1000 },
};

// Gelato Museum-Quality Matte Paper Poster, 250 gsm archival matte, natural white.
// UIDs as returned by Gelato's catalog API (catalog "posters", December 2026).
export function gelatoProductUid(size: SizeKey, orientation: "ver" | "hor"): string {
  const { widthMm, heightMm } = SIZES[size];
  const long = Math.max(widthMm, heightMm);
  const short = Math.min(widthMm, heightMm);
  return `flat_product_pf_${short}x${long}-mm_pt_250-gsm-uncoated-offwhite-archival_cl_4-0_ct_none_prt_none_sft_none_set_none_${orientation}`;
}

export interface Work {
  title: string;
  prefix: string; // file name prefix in gelato-jpg and shop-bilder
  slug: string; // URL on /shop
  sizes: SizeKey[];
  // Shopify handle, for the flat mockup, the description and redirects.
  // Left out: the script finds it by matching the title in products.json.
  shopifyHandle?: string;
}

export const WORKS: Work[] = [
  {
    title: "After Your Heart Stopped Beating",
    prefix: "after-your-heart-stopped-beating",
    slug: "after-your-heart-stopped-beating",
    sizes: ["30x40", "50x70"],
  },
  {
    title: "Your Love is like an Ocean",
    prefix: "your-love-is-like-an-ocean",
    slug: "your-love-is-like-an-ocean",
    sizes: ["30x40", "50x70"],
  },
  {
    title: "Still Life",
    prefix: "still-life",
    slug: "still-life",
    sizes: ["30x40", "50x70"],
  },
  {
    title: "En sjöglimt",
    prefix: "en-sjoglimt-1",
    slug: "en-sjoglimt",
    sizes: ["30x40", "50x70", "60x80"],
  },
  {
    title: "Fabeln om Den flitige Bävern och Papperssvanen 5:8",
    prefix: "papperssvanen-5",
    slug: "papperssvanen-5-8",
    sizes: ["30x40", "50x70", "60x80"],
  },
  {
    title: "Fabeln om Den flitige Bävern och Papperssvanen 2:8",
    prefix: "papperssvanen-2",
    slug: "papperssvanen-2-8",
    sizes: ["30x40", "50x70", "70x100"],
  },
  {
    title:
      "I Keep My Son in a Box of Glass. But He Mistook His Aquarium for an Ocean and Swim Away",
    prefix: "parenthood-1",
    slug: "i-keep-my-son-in-a-box-of-glass",
    sizes: ["30x40", "50x70", "70x70"],
  },
];

// Shopify policy pages, imported as shopPage entries.
export const POLICIES = [
  { shopifyPath: "terms-of-service", slug: "terms", title: "Terms of Service" },
  { shopifyPath: "refund-policy", slug: "returns", title: "Returns and Refunds" },
  { shopifyPath: "shipping-policy", slug: "shipping", title: "Shipping" },
  { shopifyPath: "privacy-policy", slug: "privacy", title: "Privacy Policy" },
  { shopifyPath: "contact-information", slug: "contact", title: "Contact Information" },
];
