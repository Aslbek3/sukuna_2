"use client";

import { useSyncExternalStore } from "react";
import { applyTheme, currentTheme, THEME_EVENT, type Theme } from "@/lib/theme";

function subscribe(cb: () => void) {
  window.addEventListener(THEME_EVENT, cb);
  return () => window.removeEventListener(THEME_EVENT, cb);
}

// Pastki menyudagi surgich: quyosh (oq ko'rinish) va oy (qora ko'rinish), doira hozirgi mavzu ustida turadi.
// Ko'rinishi dark: sinflari bilan boshqariladi, shuning uchun sahifa ochilganda joyidan sakramaydi
export function ThemeToggle() {
  const theme = useSyncExternalStore<Theme>(subscribe, currentTheme, () => "light");
  const isDark = theme === "dark";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label="Qora ko'rinish"
      onClick={() => applyTheme(isDark ? "light" : "dark", true)}
      className="flex h-11 w-20 shrink-0 items-center justify-center rounded-full"
    >
      <span className="relative flex h-9 w-[4.25rem] items-center justify-between rounded-full bg-paper px-[9px] text-ink-soft ring-1 ring-inset ring-line">
        <span className="absolute left-1 top-1 size-7 rounded-full bg-ink transition-transform duration-300 ease-out dark:translate-x-8" />
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          aria-hidden="true"
          className="relative size-[18px] text-paper transition-colors duration-300 dark:text-ink-soft"
        >
          <circle cx="12" cy="12" r="4.2" fill="currentColor" />
          <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
        </svg>
        <svg
          viewBox="0 0 24 24"
          fill="currentColor"
          aria-hidden="true"
          className="relative size-[18px] transition-colors duration-300 dark:text-paper"
        >
          <path d="M20.5 14.6A8.6 8.6 0 0 1 9.4 3.5a.7.7 0 0 0-.9-.9 9.7 9.7 0 1 0 12.9 12.9.7.7 0 0 0-.9-.9Z" />
        </svg>
      </span>
    </button>
  );
}
