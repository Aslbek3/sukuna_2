"use client";

import { useSyncExternalStore } from "react";
import { applyTheme, currentTheme, THEME_EVENT, type Theme } from "@/lib/theme";

function subscribe(cb: () => void) {
  window.addEventListener(THEME_EVENT, cb);
  return () => window.removeEventListener(THEME_EVENT, cb);
}

// Pastki menyudagi tugma: hozirgi mavzuning teskarisiga o'tadi
export function ThemeToggle({ className }: { className?: string }) {
  const theme = useSyncExternalStore<Theme>(subscribe, currentTheme, () => "light");
  const next: Theme = theme === "dark" ? "light" : "dark";
  return (
    <button
      type="button"
      onClick={() => applyTheme(next, true)}
      aria-label={next === "dark" ? "Qora ko'rinishga o'tish" : "Oq ko'rinishga o'tish"}
      className={className}
    >
      {next === "dark" ? "Qora" : "Oq"}
    </button>
  );
}
