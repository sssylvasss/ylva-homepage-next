"use client";

import type { PublicProduct } from "../../lib/shop/content";
import { formatPrice } from "../../lib/shop/config";
import {
  CardImage,
  CardImageFrame,
  CardLink,
  CardPrice,
  CardTitle,
  PageTitle,
  ProductGrid,
  Text,
} from "../../components/shop/StyleShop";

export default function ShopClient({ products }: { products: PublicProduct[] }) {
  return (
    <>
      <PageTitle>Art prints</PageTitle>
      {products.length === 0 ? (
        <Text>New prints are on their way. Please check back soon.</Text>
      ) : (
        <ProductGrid>
          {products.map((product) => {
            const image = product.images[0];
            const from = Math.min(...product.variants.map((v) => v.price));
            return (
              <li key={product.id}>
                <CardLink href={`/shop/${product.slug}`}>
                  <CardImageFrame>
                    {image && (
                      <CardImage
                        src={image.url}
                        alt={image.alt || product.title}
                        fill
                        sizes="(max-width: 520px) 90vw, (max-width: 991px) 45vw, 30vw"
                      />
                    )}
                  </CardImageFrame>
                  <CardTitle>{product.title}</CardTitle>
                  {Number.isFinite(from) && <CardPrice>From {formatPrice(from)}</CardPrice>}
                </CardLink>
              </li>
            );
          })}
        </ProductGrid>
      )}
    </>
  );
}
