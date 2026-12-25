"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import type { ShopImage } from "../../../lib/shop/content";
import { formatPrice, MAX_QUANTITY, SHIPPING_SEK } from "../../../lib/shop/config";
import { removeFromCart, setQuantity, useCart } from "../../../lib/shop/cart";
import {
  Button,
  CartInfo,
  CartList,
  CartRow,
  CartThumb,
  CheckoutArea,
  Muted,
  Notice,
  PageTitle,
  QuantityButton,
  QuantityControls,
  Text,
  TextButton,
  Totals,
} from "../../../components/shop/StyleShop";

export interface CartVariant {
  title: string;
  slug: string;
  sizeLabel: string;
  borderless: boolean;
  price: number;
  image?: ShopImage;
}

interface CartClientProps {
  variants: Record<string, CartVariant>;
  swish: boolean;
}

export default function CartClient({ variants, swish }: CartClientProps) {
  const cart = useCart();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Variants no longer in the shop are left out here and removed at checkout
  const lines = cart.flatMap((item) => {
    const variant = variants[item.variantId];
    return variant ? [{ ...item, variant }] : [];
  });
  const subtotal = lines.reduce((sum, l) => sum + l.variant.price * l.quantity, 0);

  const checkout = async () => {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: cart }),
      });
      const data = await response.json();
      if (response.ok && data.url) {
        window.location.assign(data.url);
        return; // stay busy while the browser leaves
      }
      if (response.status === 409 && Array.isArray(data.unavailable)) {
        removeFromCart(data.unavailable);
      }
      setError(data.error || "Checkout could not be started. Please try again.");
    } catch {
      setError("Checkout could not be started. Please check your connection and try again.");
    }
    setBusy(false);
  };

  if (lines.length === 0) {
    return (
      <>
        <PageTitle>Cart</PageTitle>
        <Text>
          Your cart is empty. <Link href="/shop">See the prints</Link>
        </Text>
      </>
    );
  }

  return (
    <>
      <PageTitle>Cart</PageTitle>
      <CartList>
        {lines.map(({ variantId, quantity, variant }) => (
          <CartRow key={variantId}>
            <CartThumb>
              {variant.image && (
                <Image
                  src={variant.image.url}
                  alt={variant.image.alt || variant.title}
                  fill
                  sizes="110px"
                  style={{ objectFit: "contain" }}
                />
              )}
            </CartThumb>
            <CartInfo>
              <h2>
                <Link href={`/shop/${variant.slug}`}>{variant.title}</Link>
              </h2>
              <p>
                {variant.sizeLabel}, {variant.borderless ? "borderless" : "white border"}
              </p>
              <QuantityControls>
                <QuantityButton
                  type="button"
                  aria-label={`One less ${variant.title}`}
                  onClick={() => setQuantity(variantId, quantity - 1)}
                >
                  −
                </QuantityButton>
                <span aria-label="Quantity">{quantity}</span>
                <QuantityButton
                  type="button"
                  aria-label={`One more ${variant.title}`}
                  disabled={quantity >= MAX_QUANTITY}
                  onClick={() => setQuantity(variantId, quantity + 1)}
                >
                  +
                </QuantityButton>
                <TextButton type="button" onClick={() => removeFromCart([variantId])}>
                  Remove
                </TextButton>
              </QuantityControls>
            </CartInfo>
            <span>{formatPrice(variant.price * quantity)}</span>
          </CartRow>
        ))}
      </CartList>

      <Totals>
        <dt>Prints</dt>
        <dd>{formatPrice(subtotal)}</dd>
        <dt>Shipping, Sweden and EU</dt>
        <dd>{formatPrice(SHIPPING_SEK)}</dd>
        <dt className="total">Total</dt>
        <dd className="total">{formatPrice(subtotal + SHIPPING_SEK)}</dd>
      </Totals>

      <CheckoutArea>
        <Button type="button" onClick={checkout} disabled={busy}>
          {busy ? "One moment..." : "Go to checkout"}
        </Button>
        <Notice role="alert">{error}</Notice>
        <Text>
          <Muted>
            Prices include 25% VAT. Pay by {swish ? "card or Swish" : "card"}. Printed to
            order, see{" "}
            <Link href="/shop/policies/shipping">shipping</Link> for delivery times.
          </Muted>
        </Text>
      </CheckoutArea>
    </>
  );
}
