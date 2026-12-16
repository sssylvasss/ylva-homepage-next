import type { Metadata } from "next";
import { fetchShopProducts } from "../../lib/shop/content";
import ShopClient from "./ShopClient";

export const metadata: Metadata = {
  title: "Prints | Ylva Landoff Lindberg",
  description:
    "Art prints of paper collages by Swedish artist Ylva Landoff Lindberg. Archival matte paper, printed to order and shipped in Sweden and the EU.",
};

export const revalidate = 3600;

export default async function ShopPage() {
  const products = await fetchShopProducts();
  return <ShopClient products={products} />;
}
