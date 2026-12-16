/** @type {import('next').NextConfig} */

// Shopify product handle -> /shop slug, written by `npm run shop:upload`.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const shopRedirects = require("./shop-redirects.json");

// The old Shopify store, once shop.ylvalandofflindberg.com points to Netlify.
const OLD_SHOP_HOST = "shop.ylvalandofflindberg.com";
const SITE = "https://ylvalandofflindberg.com";
const onOldShop = [{ type: "host", value: OLD_SHOP_HOST }];

const POLICY_REDIRECTS = {
  "terms-of-service": "terms",
  "refund-policy": "returns",
  "shipping-policy": "shipping",
  "privacy-policy": "privacy",
  "contact-information": "contact",
};

const oldShopRedirects = [
  ...shopRedirects.map(({ handle, slug }) => ({
    source: `/products/${handle}`,
    destination: `${SITE}/shop/${slug}`,
  })),
  ...Object.entries(POLICY_REDIRECTS).map(([from, to]) => ({
    source: `/policies/${from}`,
    destination: `${SITE}/shop/policies/${to}`,
  })),
  { source: "/pages/about", destination: `${SITE}/art` },
  { source: "/pages/contact", destination: `${SITE}/contact` },
  { source: "/pages/withdrawal-form", destination: `${SITE}/shop/withdrawal` },
  { source: "/cart", destination: `${SITE}/shop/cart` },
  // Everything else on the old shop, including /collections/all and unknown products
  { source: "/:path*", destination: `${SITE}/shop` },
].map((rule) => ({ ...rule, has: onOldShop, permanent: true }));

const nextConfig = {
  async redirects() {
    return [
      ...oldShopRedirects,
      {
        source: "/home",
        destination: "/collage",
        permanent: false,
      },
    ];
  },
  reactStrictMode: true,
  compiler: {
    styledComponents: true,
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.ctfassets.net",
      },
    ],
    deviceSizes: [520, 900, 1200],
    imageSizes: [320, 480],
    formats: ["image/avif", "image/webp"],
  },
};

module.exports = nextConfig;
