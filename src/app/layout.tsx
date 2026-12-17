import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import "./globals.css";

// Shriftlar loyiha ichida saqlanadi (Google Fonts'ga ulanish shart emas)
const unbounded = localFont({
  variable: "--font-unbounded",
  display: "swap",
  src: [
    { path: "../fonts/unbounded-latin-wght-normal.woff2", weight: "200 900", style: "normal" },
  ],
});
const manrope = localFont({
  variable: "--font-manrope",
  display: "swap",
  src: [
    { path: "../fonts/manrope-latin-wght-normal.woff2", weight: "200 800", style: "normal" },
  ],
});

export const metadata: Metadata = {
  title: { default: "Phone Bazaar — telefonlar do'koni", template: "%s — Phone Bazaar" },
  description: "Yangi va ishlatilgan telefonlar. Narxlar, xususiyatlar va tezkor buyurtma.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#14298a",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="uz" className={`${unbounded.variable} ${manrope.variable}`}>
      <body className="flex min-h-dvh flex-col">
        <SiteHeader />
        <div className="flex-1">{children}</div>
        <SiteFooter />
      </body>
    </html>
  );
}
