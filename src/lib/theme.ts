// Mavzu: "light" (oq) yoki "dark" (qora). Tanlov brauzerda saqlanadi; saqlanmagan bo'lsa Telegram yoki tizim mavzusi olinadi.
export type Theme = "light" | "dark";

export const THEME_KEY = "theme";
export const THEME_EVENT = "themechange";

// Sahifa chizilishidan oldin ishlaydi (miltillamasligi uchun): <head> ichiga qo'yiladi
export const themeInitScript = `try{var t=localStorage.getItem("${THEME_KEY}");if(t!=="light"&&t!=="dark"){var w=window.Telegram&&window.Telegram.WebApp;t=w&&(w.colorScheme==="dark"||w.colorScheme==="light")?w.colorScheme:(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light")}document.documentElement.dataset.theme=t}catch(e){}`;

export function currentTheme(): Theme {
  return typeof document !== "undefined" && document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

const COLORS = { light: "#ffffff", dark: "#000000" } as const;

export function applyTheme(theme: Theme, save: boolean) {
  document.documentElement.dataset.theme = theme;
  if (save) {
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {}
  }
  const tg = window.Telegram?.WebApp;
  tg?.setHeaderColor?.(COLORS[theme]);
  tg?.setBackgroundColor?.(COLORS[theme]);
  window.dispatchEvent(new Event(THEME_EVENT));
}

export function hasSavedTheme() {
  try {
    const t = localStorage.getItem(THEME_KEY);
    return t === "light" || t === "dark";
  } catch {
    return false;
  }
}
