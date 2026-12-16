import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { POLICY_LINKS } from "../../../../lib/shop/config";
import { fetchShopPage } from "../../../../lib/shop/content";
import PolicyClient from "./PolicyClient";

export const revalidate = 3600;

export function generateStaticParams() {
  return POLICY_LINKS.map(({ slug }) => ({ slug }));
}

export async function generateMetadata(props: PageProps<"/shop/policies/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  const page = await fetchShopPage(slug);
  return page ? { title: `${page.title} | Ylva Landoff Lindberg` } : {};
}

export default async function PolicyPage(props: PageProps<"/shop/policies/[slug]">) {
  const { slug } = await props.params;
  const page = await fetchShopPage(slug);
  if (!page) notFound();
  return <PolicyClient page={page} />;
}
