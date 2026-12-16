"use client";

import { useState } from "react";
import Link from "next/link";
import { WITHDRAWAL_DAYS } from "../../../lib/shop/config";
import {
  Button,
  ButtonStack,
  Field,
  Form,
  Honeypot,
  Notice,
  PageTitle,
  SecondaryButton,
  SummaryList,
  Text,
} from "../../../components/shop/StyleShop";

// EU withdrawal function, in two steps as the 2023 directive requires:
// fill in the form, then confirm with a clearly labelled button.

interface Details {
  orderNumber: string;
  name: string;
  email: string;
  items: string;
  website: string; // honeypot
}

const EMPTY: Details = { orderNumber: "", name: "", email: "", items: "", website: "" };

export default function WithdrawalClient() {
  const [details, setDetails] = useState<Details>(EMPTY);
  const [step, setStep] = useState<"form" | "confirm" | "done">("form");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [receivedAt, setReceivedAt] = useState("");

  const update = (key: keyof Details) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setDetails((d) => ({ ...d, [key]: e.target.value }));

  const confirm = async () => {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/withdrawal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(details),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setReceivedAt(data.receivedAt);
      setStep("done");
      window.scrollTo(0, 0);
    } catch (e) {
      setError(
        (e instanceof Error && e.message) ||
          "Your withdrawal could not be sent. Please email mail@ylvalandofflindberg.com."
      );
    }
    setBusy(false);
  };

  if (step === "done") {
    return (
      <>
        <PageTitle>Withdrawal received</PageTitle>
        <Text>
          We received your withdrawal on <strong>{receivedAt}</strong>. A confirmation has been sent to{" "}
          {details.email}.
        </Text>
        <Text>We will email you about how to return the print.</Text>
        <Text>
          <Link href="/shop">Back to the prints</Link>
        </Text>
      </>
    );
  }

  if (step === "confirm") {
    return (
      <>
        <PageTitle>Confirm your withdrawal</PageTitle>
        <Text>Please check the details below. Your withdrawal is sent when you press the button.</Text>
        <SummaryList>
          <dt>Order number</dt>
          <dd>{details.orderNumber}</dd>
          <dt>Name</dt>
          <dd>{details.name}</dd>
          <dt>Email</dt>
          <dd>{details.email}</dd>
          <dt>Items</dt>
          <dd>{details.items}</dd>
        </SummaryList>
        <ButtonStack>
          <Button type="button" onClick={confirm} disabled={busy}>
            {busy ? "Sending..." : "Confirm withdrawal"}
          </Button>
          <SecondaryButton type="button" onClick={() => setStep("form")} disabled={busy}>
            Change details
          </SecondaryButton>
        </ButtonStack>
        <Notice role="alert">{error}</Notice>
      </>
    );
  }

  return (
    <>
      <PageTitle>Cancel or return an order</PageTitle>
      <Text>
        You can withdraw from your purchase within {WITHDRAWAL_DAYS} days from the day you receive your
        print, without giving a reason. Fill in the form, check your details and confirm. You get a
        confirmation by email with the date and time we received it.
      </Text>
      <Text>
        Read more in our <Link href="/shop/policies/returns">return policy</Link>.
      </Text>
      <Form
        onSubmit={(e) => {
          e.preventDefault();
          setStep("confirm");
        }}
      >
        <Field>
          Order number
          <input
            required
            maxLength={40}
            value={details.orderNumber}
            onChange={update("orderNumber")}
            placeholder="YL-XXXXXX"
            autoComplete="off"
          />
        </Field>
        <Field>
          Name
          <input required maxLength={120} value={details.name} onChange={update("name")} autoComplete="name" />
        </Field>
        <Field>
          Email
          <input
            required
            type="email"
            maxLength={200}
            value={details.email}
            onChange={update("email")}
            autoComplete="email"
          />
        </Field>
        <Field>
          Which items
          <textarea
            required
            rows={3}
            maxLength={1000}
            value={details.items}
            onChange={update("items")}
            placeholder="For example: Still Life, 50 x 70 cm. Or: the whole order."
          />
        </Field>
        <Honeypot aria-hidden="true">
          <label>
            Website
            <input tabIndex={-1} autoComplete="off" value={details.website} onChange={update("website")} />
          </label>
        </Honeypot>
        <Button type="submit">Continue</Button>
      </Form>
    </>
  );
}
