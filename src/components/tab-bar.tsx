"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { checkAdmin } from "@/app/admin/actions";
import { ThemeToggle } from "./theme-toggle";

const tabs = [
  { href: "/", label: "Telefonlar", match: (p: string) => p === "/" || p.startsWith("/phones") },
];
const adminTab = { href: "/admin", label: "Admin", match: (p: string) => p.startsWith("/admin") };

export function TabBar() {
  const pathname = usePathname();
  const [isAdmin, setIsAdmin] = useState(false);
  // Admin tabi faqat superadminga ko'rinadi (initData serverda tekshiriladi)
  useEffect(() => {
    const initData = window.Telegram?.WebApp?.initData;
    if (initData) void checkAdmin(initData).then(setIsAdmin);
  }, []);
  return (
    <nav
      aria-label="Asosiy menyu"
      className="fixed inset-x-0 bottom-0 z-30 mx-auto flex max-w-md border-t border-ink bg-paper pb-[env(safe-area-inset-bottom)] backdrop-blur"
    >
      {(isAdmin ? [...tabs, adminTab] : tabs).map((t) => {
        const active = t.match(pathname);
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={`flex h-14 flex-1 items-center justify-center text-sm font-semibold ${active ? "bg-ink text-paper" : "text-ink"}`}
          >
            {t.label}
          </Link>
        );
      })}
      <ThemeToggle className="flex h-14 w-24 shrink-0 items-center justify-center border-l border-ink text-sm font-semibold text-ink" />
    </nav>
  );
}
