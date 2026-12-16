import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { fetchShopProduct, fetchShopProducts } from "../../../lib/shop/content";
import ProductClient from "./ProductClient";

export const revalidate = 3600;

export async function generateStaticParams() {
  const products = await fetchShopProducts();
  return products.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata(props: PageProps<"/shop/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  const product = await fetchShopProduct(slug);
  if (!product) return {};
  const title = `${product.seoTitle || product.title} | Ylva Landoff Lindberg`;
  const description =
    product.seoDescription ||
    `Art print of the paper collage ${product.title} by Swedish artist Ylva Landoff Lindberg.`;
  const image = product.images[0];
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      images: image ? [{ url: `${image.url}?w=1200`, alt: image.alt }] : undefined,
    },
  };
}

export default async function ProductPage(props: PageProps<"/shop/[slug]">) {
  const { slug } = await props.params;
  const product = await fetchShopProduct(slug);
  if (!product) notFound();
  return <ProductClient product={product} />;
}
