"use server";

import bcrypt from "bcryptjs";
import { updateTag } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { TELEGRAM_KEY, parseTelegramUsername } from "@/lib/settings";

export type SettingsState = { error?: string; saved?: boolean } | null;

export async function saveSettings(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  await requireAdmin();
  const raw = String(formData.get("telegram") ?? "").trim();
  if (!raw) {
    await db.setting.deleteMany({ where: { key: TELEGRAM_KEY } });
  } else {
    const username = parseTelegramUsername(raw);
    if (!username) return { error: "Username noto'g'ri. 5-32 ta harf, raqam yoki _ bo'lsin, masalan @admin_nomi." };
    await db.setting.upsert({ where: { key: TELEGRAM_KEY }, update: { value: username }, create: { key: TELEGRAM_KEY, value: username } });
  }
  updateTag("settings");
  return { saved: true };
}

export async function changePassword(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  const admin = await requireAdmin();
  const current = String(formData.get("current") ?? "");
  const next = String(formData.get("next") ?? "");
  const user = await db.user.findUnique({ where: { id: admin.id }, select: { passwordHash: true } });
  if (!user?.passwordHash || !(await bcrypt.compare(current, user.passwordHash))) {
    return { error: "Hozirgi parol noto'g'ri." };
  }
  if (next.length < 10) return { error: "Yangi parol kamida 10 ta belgidan iborat bo'lsin." };
  if (next === current) return { error: "Yangi parol hozirgisidan farq qilsin." };
  await db.user.update({ where: { id: admin.id }, data: { passwordHash: await bcrypt.hash(next, 12) } });
  return { saved: true };
}
