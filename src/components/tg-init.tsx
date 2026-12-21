"use client";

import { useEffect, useSyncExternalStore } from "react";
import { usePathname, useRouter } from "next/navigation";
import { applyTheme, currentTheme, hasSavedTheme } from "@/lib/theme";

type TgWebApp = {
  initData: string;
  initDataUnsafe: { start_param?: string };
  ready(): void;
  expand(): void;
  setHeaderColor?(c: string): void;
  setBackgroundColor?(c: string): void;
  BackButton: { show(): void; hide(): void; onClick(f: () => void): void; offClick(f: () => void): void };
  openTelegramLink(url: string): void;
  platform?: string;
  colorScheme?: "light" | "dark";
};

declare global {
  interface Window {
    Telegram?: { WebApp?: TgWebApp };
  }
}

// Telegram ichidamizmi? Klaviatura tugmasidan ochilganda initData bo'sh bo'ladi, lekin platform "unknown" emas.
export function inTelegram() {
  const tg = typeof window === "undefined" ? undefined : window.Telegram?.WebApp;
  return !!tg && (!!tg.initData || (!!tg.platform && tg.platform !== "unknown"));
}

// Mini App faqat Telegram ichida ochiladi. Brauzerda sinash uchun (dev yoki NEXT_PUBLIC_ALLOW_BROWSER=true) ruxsat.
const ALLOW_BROWSER = process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_ALLOW_BROWSER === "true";
const BOT = process.env.NEXT_PUBLIC_BOT_USERNAME;

// Kanal tugmasidan kelgan havola: startapp=p_<slug> (telefon) yoki s_<slug> (do'kon)
const ENTRY_KEY = "tg-entry";

function startPath(param?: string) {
  if (!param) return null;
  if (/^p_[a-z0-9-]+$/.test(param)) return `/phones/${param.slice(2)}`;
  if (/^s_[a-z0-9-]+$/.test(param)) return `/shop/${param.slice(2)}`;
  return null;
}

export function TgInit() {
  const router = useRouter();
  const pathname = usePathname();
  // Serverda va birinchi chizishda false; brauzerda Telegram ma'lumoti yo'q bo'lsa true
  const blocked = useSyncExternalStore(
    () => () => {},
    () => !ALLOW_BROWSER && !inTelegram(),
    () => false,
  );

  useEffect(() => {
    const tg = window.Telegram?.WebApp;
    if (!tg || !inTelegram()) return;
    tg.ready();
    tg.expand();
    // Foydalanuvchi mavzuni qo'lda tanlamagan bo'lsa, Telegram mavzusiga moslanadi
    applyTheme(hasSavedTheme() ? currentTheme() : (tg.colorScheme ?? currentTheme()), false);
    if (pathname === "/" && !sessionStorage.getItem("tg-start-done")) {
      sessionStorage.setItem("tg-start-done", "1");
      const target = startPath(tg.initDataUnsafe?.start_param);
      if (target) {
        // Kanaldan kelgan havola: "Orqaga" bosh sahifaga olib borishi uchun kirish sahifasini eslab qolamiz
        sessionStorage.setItem(ENTRY_KEY, target);
        router.replace(target);
      }
    }
  }, [pathname, router]);

  // Telegram'ning "orqaga" tugmasi: bosh sahifalardan tashqarida ko'rinadi
  useEffect(() => {
    const back = window.Telegram?.WebApp?.BackButton;
    if (!back) return;
    const root = pathname === "/" || pathname === "/shops";
    const go = () => {
      // Havoladan to'g'ridan-to'g'ri ochilgan sahifada orqaga qaytadigan tarix yo'q: bosh sahifaga o'tamiz
      if (sessionStorage.getItem(ENTRY_KEY) === pathname) {
        sessionStorage.removeItem(ENTRY_KEY);
        router.replace("/");
      } else router.back();
    };
    if (root) back.hide();
    else {
      back.show();
      back.onClick(go);
    }
    return () => back.offClick(go);
  }, [pathname, router]);

  if (!blocked) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink p-8 text-center text-paper">
      <div>
        <p className="font-display text-2xl font-bold">Phone Bazaar</p>
        <p className="mt-3 text-paper/80">Bu sahifa faqat Telegram ichida ochiladi.</p>
        {BOT && (
          <a href={`https://t.me/${BOT}`} className="mt-6 inline-block rounded-none bg-paper px-6 py-3 font-semibold text-ink">
            Telegram&apos;da ochish
          </a>
        )}
      </div>
    </div>
  );
}
