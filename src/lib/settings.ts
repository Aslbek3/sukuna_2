import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "./db";

export const TELEGRAM_KEY = "adminTelegram";

export async function getSetting(key: string): Promise<string | null> {
  "use cache";
  cacheTag("settings");
  cacheLife("hours");
  const row = await db.setting.findUnique({ where: { key } });
  return row?.value ?? null;
}

// "@name", "name" yoki "https://t.me/name" ko'rinishlarini qabul qiladi
export function parseTelegramUsername(input: string): string | null {
  const v = input.trim().replace(/^https?:\/\/(t\.me|telegram\.me)\//i, "").replace(/^@/, "").replace(/[/?#].*$/, "");
  return /^[A-Za-z][A-Za-z0-9_]{4,31}$/.test(v) ? v : null;
}
