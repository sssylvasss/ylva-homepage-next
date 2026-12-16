"use client";
import React from "react";
import Link from "next/link";
import { POLICY_LINKS } from "../../lib/shop/config";
import { Main, BottomTextWrapper, Text, ShopLinks } from "./StyleFooter";

const Footer: React.FC = () => {
  return (
    <Main>
      <BottomTextWrapper>
        <nav aria-label="Shop information">
          <ShopLinks>
            {POLICY_LINKS.map(({ slug, label }) => (
              <li key={slug}>
                <Link href={`/shop/policies/${slug}`}>{label}</Link>
              </li>
            ))}
            <li>
              <Link href="/shop/withdrawal">Cancel or return an order</Link>
            </li>
          </ShopLinks>
        </nav>
        <Text>Website Developed by Ylva Landoff Lindberg</Text>
      </BottomTextWrapper>
    </Main>
  );
};

export default Footer;
