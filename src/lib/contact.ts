import "server-only";
import { TELEGRAM_KEY, getSetting } from "./settings";

// "Admin bilan bog'lanish" tugmasi admin Telegram lichkasini ochadi.
// Username admin panelda (Sozlamalar) kiritiladi. Kiritilmagan bo'lsa, tugma ko'rinmaydi.
export async function telegramDm(text?: string): Promise<string | null> {
  const username = await getSetting(TELEGRAM_KEY);
  if (!username) return null;
  const base = `https://t.me/${username}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}
