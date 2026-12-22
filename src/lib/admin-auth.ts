import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

const MAX_AGE_SECONDS = 24 * 60 * 60;

function adminIds() {
  return new Set(
    (process.env.TELEGRAM_ADMIN_IDS ?? "")
      .split(/[,\s]+/)
      .filter(Boolean)
      .map(Number)
      .filter(Number.isSafeInteger),
  );
}

// Telegram WebApp initData'ni tekshiradi (HMAC-SHA256, bot tokeni bilan) va foydalanuvchi superadmin ekanini aniqlaydi.
export function verifyAdmin(initData: string | null | undefined): boolean {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token || !initData || initData.length > 4096) return false;
  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  if (!hash || !/^[0-9a-f]{64}$/.test(hash)) return false;
  params.delete("hash");
  const check = [...params.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([k, v]) => `${k}=${v}`)
    .join("\n");
  const secret = createHmac("sha256", "WebAppData").update(token).digest();
  const expected = createHmac("sha256", secret).update(check).digest();
  const given = Buffer.from(hash, "hex");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return false;

  const authDate = Number(params.get("auth_date"));
  if (!Number.isFinite(authDate) || Date.now() / 1000 - authDate > MAX_AGE_SECONDS) return false;
  try {
    const user = JSON.parse(params.get("user") ?? "null") as { id?: number } | null;
    return !!user?.id && adminIds().has(user.id);
  } catch {
    return false;
  }
}
