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
      className="pop fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-[26rem] gap-1 rounded-full bg-porcelain p-1.5"
    >
      {(isAdmin ? [...tabs, adminTab] : tabs).map((t) => {
        const active = t.match(pathname);
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={`flex h-11 flex-1 items-center justify-center rounded-full text-sm font-bold ${active ? "bg-accent text-on-accent" : "text-ink-soft"}`}
          >
            {t.label}
          </Link>
        );
      })}
      <ThemeToggle className="flex h-11 w-20 shrink-0 items-center justify-center rounded-full text-sm font-bold text-ink-soft" />
    </nav>
  );
}
