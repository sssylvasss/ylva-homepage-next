"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cartCount, useCart } from "../../lib/shop/cart";
import { ShopBar, ShopWrapper } from "./StyleShop";

// Frame around every /shop page: a bar with the shop link and the cart.
export default function ShopFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const count = cartCount(useCart());

  return (
    <ShopWrapper>
      <ShopBar>
        <Link href="/shop" aria-current={pathname === "/shop" ? "page" : undefined}>
          Prints
        </Link>
        <Link
          href="/shop/cart"
          aria-current={pathname === "/shop/cart" ? "page" : undefined}
          aria-label={`Cart, ${count} ${count === 1 ? "item" : "items"}`}
        >
          Cart ({count})
        </Link>
      </ShopBar>
      {children}
    </ShopWrapper>
  );
}
