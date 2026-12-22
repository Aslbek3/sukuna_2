import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Suspense } from "react";
import Script from "next/script";
import { TabBar } from "@/components/tab-bar";
import { TgInit } from "@/components/tg-init";
import { themeInitScript } from "@/lib/theme";
import "./globals.css";

// Shriftlar loyiha ichida saqlanadi (Google Fonts'ga ulanish shart emas)
const unbounded = localFont({
  variable: "--font-unbounded",
  display: "swap",
  src: [{ path: "../fonts/unbounded-latin-wght-normal.woff2", weight: "200 900", style: "normal" }],
});
const manrope = localFont({
  variable: "--font-manrope",
  display: "swap",
  src: [{ path: "../fonts/manrope-latin-wght-normal.woff2", weight: "200 800", style: "normal" }],
});

export const metadata: Metadata = {
  title: { default: "Phone Bazaar", template: "%s — Phone Bazaar" },
  description: "Telefonlar bozori: telefonlar, narxlar va sotuvchiga tezkor yozish.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="uz" suppressHydrationWarning className={`${unbounded.variable} ${manrope.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>
        <Script src="https://telegram.org/js/telegram-web-app.js" strategy="beforeInteractive" />
        <Suspense>
          <TgInit />
        </Suspense>
        <div className="mx-auto min-h-dvh max-w-md bg-paper pb-24">{children}</div>
        <Suspense>
          <TabBar />
        </Suspense>
      </body>
    </html>
  );
}
