"use client";

import { useEffect } from "react";
import Link from "next/link";
import { clearCart } from "../../../lib/shop/cart";
import { PageTitle, Text } from "../../../components/shop/StyleShop";

interface SuccessClientProps {
  order?: { orderNumber: string; email: string; paid: boolean };
}

export default function SuccessClient({ order }: SuccessClientProps) {
  // Only a real Checkout Session empties the cart
  useEffect(() => {
    if (order) clearCart();
  }, [order]);

  return (
    <>
      <PageTitle>Thank you for your order</PageTitle>
      {order?.orderNumber && (
        <Text>
          Your order number is <strong>{order.orderNumber}</strong>.
        </Text>
      )}
      {order && !order.paid && (
        <Text>
          We are waiting for the payment to be confirmed. You will get an email as soon as it is.
        </Text>
      )}
      <Text>
        {order?.email
          ? `A confirmation is on its way to ${order.email}.`
          : "A confirmation is on its way to your email."}{" "}
        Your print is made to order, and you will get an email with tracking when it has been sent.
      </Text>
      <Text>
        <Link href="/shop">Back to the prints</Link>
      </Text>
    </>
  );
}
