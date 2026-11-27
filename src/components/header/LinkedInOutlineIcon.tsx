"use client";
import React from "react";
import SvgIcon, { SvgIconProps } from "@mui/material/SvgIcon";

// Outline LinkedIn icon drawn to match MUI's Instagram icon
// (MUI only ships a filled LinkedIn logo)
const LinkedInOutlineIcon: React.FC<SvgIconProps> = (props) => (
  <SvgIcon {...props}>
    <g
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <path d="M8 11v6" />
      <path d="M12 17v-6" />
      <path d="M12 13.5a2.5 2.5 0 0 1 5 0V17" />
    </g>
    <circle cx="8" cy="7.9" r="1.15" />
  </SvgIcon>
);

export default LinkedInOutlineIcon;
