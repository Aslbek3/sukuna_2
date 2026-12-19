"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [
  { href: "/", label: "Telefonlar", match: (p: string) => p === "/" || p.startsWith("/phones") },
  { href: "/shops", label: "Do'konlar", match: (p: string) => p.startsWith("/shops") || p.startsWith("/shop/") },
];

export function TabBar() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Asosiy menyu"
      className="fixed inset-x-0 bottom-0 z-30 mx-auto flex max-w-md border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
    >
      {tabs.map((t) => {
        const active = t.match(pathname);
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={`flex h-14 flex-1 items-center justify-center text-sm font-semibold ${active ? "text-cobalt" : "text-ink-soft"}`}
          >
            <span className={active ? "border-b-2 border-cobalt pb-0.5" : "pb-0.5"}>{t.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
