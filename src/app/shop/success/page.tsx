import type { Metadata } from "next";
import { stripe } from "../../../lib/shop/stripe";
import SuccessClient from "./SuccessClient";

export const metadata: Metadata = {
  title: "Thank you | Ylva Landoff Lindberg",
  robots: { index: false },
};

export default async function SuccessPage(props: PageProps<"/shop/success">) {
  const { session_id } = await props.searchParams;
  let order: { orderNumber: string; email: string; paid: boolean } | undefined;

  if (typeof session_id === "string" && session_id.startsWith("cs_")) {
    try {
      const session = await stripe().checkout.sessions.retrieve(session_id);
      order = {
        orderNumber: session.metadata?.orderNumber ?? "",
        email: session.customer_details?.email ?? "",
        paid: session.payment_status === "paid",
      };
    } catch {
      // Unknown session: show the general thank-you text
    }
  }

  return <SuccessClient order={order} />;
}
