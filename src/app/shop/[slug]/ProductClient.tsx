"use client";

import { useState } from "react";
import Link from "next/link";
import type { PublicProduct } from "../../../lib/shop/content";
import { formatPrice } from "../../../lib/shop/config";
import { addToCart } from "../../../lib/shop/cart";
import ProductGallery from "../../../components/shop/ProductGallery";
import RichText from "../../../components/shop/RichText";
import {
  Button,
  Description,
  InfoColumn,
  Notice,
  Price,
  ProductLayout,
  ProductTitle,
  SizeFieldset,
  SizeOption,
} from "../../../components/shop/StyleShop";

export default function ProductClient({ product }: { product: PublicProduct }) {
  const [variantId, setVariantId] = useState(product.variants[0]?.id);
  const [added, setAdded] = useState(false);
  const variant = product.variants.find((v) => v.id === variantId);

  // The first product image is the flat mockup with a white border. A borderless
  // size shows its own image in that place instead.
  const images =
    variant?.borderless && variant.image
      ? [variant.image, ...product.images.slice(1)]
      : product.images;

  const onAdd = () => {
    if (!variant) return;
    addToCart(variant.id);
    setAdded(true);
  };

  return (
    <ProductLayout>
      {/* New key when the image set changes (borderless size), so it starts at image 1 */}
      <ProductGallery key={images.map((i) => i.url).join("|")} images={images} title={product.title} />

      <InfoColumn>
        <ProductTitle>{product.title}</ProductTitle>
        {variant && <Price>{formatPrice(variant.price)}</Price>}

        <SizeFieldset>
          <legend>Size</legend>
          {product.variants.map((v) => (
            <SizeOption key={v.id} $checked={v.id === variantId}>
              <input
                type="radio"
                name="size"
                value={v.id}
                checked={v.id === variantId}
                onChange={() => {
                  setVariantId(v.id);
                  setAdded(false);
                }}
              />
              <span>
                {v.sizeLabel}
                {v.borderless ? ", borderless" : ", white border"}
              </span>
              <span>{formatPrice(v.price)}</span>
            </SizeOption>
          ))}
        </SizeFieldset>

        <Button type="button" onClick={onAdd} disabled={!variant}>
          Add to cart
        </Button>
        <Notice role="status">
          {added && (
            <>
              Added to your cart. <Link href="/shop/cart">Go to cart</Link>
            </>
          )}
        </Notice>

        <Description>
          <RichText document={product.description} />
        </Description>
      </InfoColumn>
    </ProductLayout>
  );
}
