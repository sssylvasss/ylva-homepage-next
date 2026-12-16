import type { Metadata } from "next";
import { fetchShopProducts } from "../../../lib/shop/content";
import CartClient, { type CartVariant } from "./CartClient";

export const metadata: Metadata = {
  title: "Cart | Ylva Landoff Lindberg",
  robots: { index: false },
};

export const revalidate = 300;

export default async function CartPage() {
  const products = await fetchShopProducts();
  const variants: Record<string, CartVariant> = {};
  for (const p of products) {
    for (const v of p.variants) {
      variants[v.id] = {
        title: p.title,
        slug: p.slug,
        sizeLabel: v.sizeLabel,
        borderless: v.borderless,
        price: v.price,
        image: (v.borderless && v.image) || p.images[0],
      };
    }
  }
  const swish = (process.env.STRIPE_PAYMENT_METHODS || "card").includes("swish");
  return <CartClient variants={variants} swish={swish} />;
}
