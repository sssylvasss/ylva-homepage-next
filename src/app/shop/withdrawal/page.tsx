import type { Metadata } from "next";
import WithdrawalClient from "./WithdrawalClient";

export const metadata: Metadata = {
  title: "Cancel or return an order | Ylva Landoff Lindberg",
  description: "Withdraw from your order within 14 days from delivery.",
};

export default function WithdrawalPage() {
  return <WithdrawalClient />;
}
