import { Roboto } from "next/font/google";
import localFont from "next/font/local";
import Layout from "../components/Layout";
import StyledComponentsRegistry from "./registry";
import type { Metadata } from "next";
import "../styles/globals.css";

// The only font on the site: light (300) for text, bold (700) for headings.
const roboto = Roboto({
  weight: ["300", "700"],
  subsets: ["latin"],
});

// Light-only copy of Roboto (latin) for the header and menu, loaded under its own
// name. With no bold file, the browser draws their bold from the light weight,
// which gives a thinner bold than Roboto Bold.
const robotoLight = localFont({
  src: "../fonts/roboto-light-latin.woff2",
  weight: "300",
  display: "swap",
  variable: "--font-roboto-light",
});

export const metadata: Metadata = {
  title: "Ylva Landoff Lindberg",
  icons: {
    icon: "/sax-x-turkos.svg",
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={`${roboto.className} ${robotoLight.variable}`}>
        <StyledComponentsRegistry>
          <Layout>{children}</Layout>
        </StyledComponentsRegistry>
      </body>
    </html>
  );
}
