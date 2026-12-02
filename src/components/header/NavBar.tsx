"use client"
import React, { useState } from "react";
import Link from "next/link";
import { Nav, TitleText, TitleLink, DesktopLinks, SocialLinks } from "./styleHeader";
import RightNavBar, { NAV_LINKS, SOCIAL_LINKS } from "./RightNavBar";
import Burger from "./Burger";
import { usePathname } from "next/navigation";


const NavBar: React.FC = () => {
  const [open, setOpen] = useState<boolean>(false);
  const pathname = usePathname();

  return (
    <Nav>
      <TitleLink href="/">
        <TitleText>YLVA LANDOFF LINDBERG</TitleText>
      </TitleLink>
      {/* Laptop menu; phones use the burger below */}
      <DesktopLinks>
        {NAV_LINKS.map((link) => (
          <li key={link.href}>
            {link.external ? (
              <a href={link.href} target="_blank" rel="noopener noreferrer">
                {link.label}
              </a>
            ) : (
              <Link
                href={link.href}
                aria-current={pathname.startsWith(link.href) ? "page" : undefined}
              >
                {link.label}
              </Link>
            )}
          </li>
        ))}
      </DesktopLinks>
      <SocialLinks>
        {SOCIAL_LINKS.map(({ href, label, Icon }) => (
          <a
            key={href}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={label}
          >
            <Icon />
          </a>
        ))}
      </SocialLinks>
      <Burger open={open} setOpen={setOpen} />
      <RightNavBar open={open} setOpen={setOpen} />
    </Nav>
  );
};

export default NavBar;
