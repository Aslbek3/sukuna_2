"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ThemeToggle } from "./theme-toggle";

const tabs = [
  { href: "/", label: "Telefonlar", match: (p: string) => p === "/" || p.startsWith("/phones") },
  { href: "/shops", label: "Do'konlar", match: (p: string) => p.startsWith("/shops") || p.startsWith("/shop/") },
];

export function TabBar() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Asosiy menyu"
      className="fixed inset-x-0 bottom-0 z-30 mx-auto flex max-w-md border-t-2 border-ink bg-paper pb-[env(safe-area-inset-bottom)] backdrop-blur"
    >
      {tabs.map((t) => {
        const active = t.match(pathname);
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={`flex h-14 flex-1 items-center justify-center text-sm font-semibold ${active ? "bg-accent text-on-accent" : "text-ink"}`}
          >
            {t.label}
          </Link>
        );
      })}
      <ThemeToggle className="flex h-14 w-24 shrink-0 items-center justify-center border-l-2 border-ink text-sm font-semibold text-ink" />
    </nav>
  );
}
