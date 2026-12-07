"use client";
import React from "react";
import Link from "next/link";
import InstagramIcon from "@mui/icons-material/Instagram";
import LinkedInIcon from "./LinkedInOutlineIcon";
import { Ul, SocialRow } from "./styleHeader";

// Pages in the menu, shared by the phone menu and the laptop menu.
// External links open in a new tab.
export const NAV_LINKS: { href: string; label: string; external?: boolean }[] =
  [
    { href: "/art", label: "COLLAGES" },
    { href: "/video", label: "VIDEO" },
    { href: "/code", label: "CODE" },
    { href: "/cv", label: "CV" },
    { href: "/contact", label: "CONTACT" },
    {
      href: "https://ylvalandofflindberg.myshopify.com",
      label: "SHOP",
      external: true,
    },
  ];

// Social icons, shared by the phone menu and the laptop header
export const SOCIAL_LINKS = [
  {
    href: "https://www.instagram.com/ylvacollection/",
    label: "Instagram",
    Icon: InstagramIcon,
  },
  {
    href: "https://www.linkedin.com/in/ylva-landoff-lindberg/",
    label: "LinkedIn",
    Icon: LinkedInIcon,
  },
];

interface RightNavBarProps {
  open: boolean;
  setOpen: (open: boolean) => void;
}

const RightNavBar: React.FC<RightNavBarProps> = ({ open, setOpen }) => {
  return (
    <Ul open={open}>
      {NAV_LINKS.map((link) => (
        <li key={link.href}>
          {link.external ? (
            <a
              href={link.href}
              target='_blank'
              rel='noopener noreferrer'
              onClick={() => setOpen(false)}
            >
              {link.label}
            </a>
          ) : (
            <Link href={link.href} onClick={() => setOpen(false)}>
              {link.label}
            </Link>
          )}
        </li>
      ))}
      <SocialRow>
        {SOCIAL_LINKS.map(({ href, label, Icon }) => (
          <a
            key={href}
            href={href}
            target='_blank'
            rel='noopener noreferrer'
            aria-label={label}
            onClick={() => setOpen(false)}
          >
            <Icon />
          </a>
        ))}
      </SocialRow>
    </Ul>
  );
};

export default RightNavBar;
