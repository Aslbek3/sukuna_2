"use client";

import { inTelegram } from "./tg-init";

const plane = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
    <path d="M21.4 3.6 2.9 10.7c-1 .4-1 1.1-.2 1.3l4.7 1.5 1.8 5.6c.2.6.4.8.8.8.4 0 .6-.2.9-.5l2.2-2.1 4.6 3.4c.8.5 1.5.2 1.7-.8l3-14.3c.3-1.2-.4-1.7-1-1.4ZM8.5 13.3l9.9-6.2c.5-.3.9-.1.5.2l-8.1 7.3-.3 3.4-2-4.7Z" />
  </svg>
);

// Telegram ichida sotuvchi bilan chatni ichki ochadi (Mini App yopilmaydi); brauzerda oddiy havola.
export function ChatButton({ href, label = "Sotuvchiga yozish" }: { href: string; label?: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      onClick={(e) => {
        const tg = window.Telegram?.WebApp;
        if (tg && inTelegram()) {
          e.preventDefault();
          tg.openTelegramLink(href);
        }
      }}
      className="flex h-14 w-full items-center justify-center gap-2 pop rounded-2xl bg-accent text-base font-bold text-on-accent active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
    >
      {plane}
      {label}
    </a>
  );
}
