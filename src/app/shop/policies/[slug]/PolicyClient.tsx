"use client";

import type { ShopPage } from "../../../../lib/shop/content";
import RichText from "../../../../components/shop/RichText";
import { PageTitle, RichTextBody } from "../../../../components/shop/StyleShop";

export default function PolicyClient({ page }: { page: ShopPage }) {
  return (
    <>
      <PageTitle>{page.title}</PageTitle>
      <RichTextBody>
        <RichText document={page.body} />
      </RichTextBody>
    </>
  );
}
