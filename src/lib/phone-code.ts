import "server-only";
import { createHash, randomInt } from "node:crypto";
import { db } from "./db";
import { sendSms } from "./sms";

const TTL_MS = 5 * 60 * 1000;
const MAX_ATTEMPTS = 5;

function hash(phone: string, code: string) {
  return createHash("sha256")
    .update(`${phone}:${code}:${process.env.AUTH_SECRET}`)
    .digest("hex");
}

export async function issuePhoneCode(phone: string) {
  const recent = await db.phoneCode.findFirst({
    where: { phone, createdAt: { gt: new Date(Date.now() - 60 * 1000) } },
  });
  if (recent) return { ok: false as const, error: "Kodni bir daqiqadan keyin qayta so'rang." };

  const code = String(randomInt(100000, 1000000));
  await db.phoneCode.deleteMany({ where: { phone } });
  await db.phoneCode.create({
    data: { phone, codeHash: hash(phone, code), expiresAt: new Date(Date.now() + TTL_MS) },
  });
  await sendSms(phone, `Kirish kodi: ${code}`);
  return { ok: true as const };
}

export async function verifyPhoneCode(phone: string, code: string) {
  const entry = await db.phoneCode.findFirst({ where: { phone }, orderBy: { createdAt: "desc" } });
  if (!entry || entry.expiresAt < new Date() || entry.attempts >= MAX_ATTEMPTS) return false;
  if (entry.codeHash !== hash(phone, code.trim())) {
    await db.phoneCode.update({ where: { id: entry.id }, data: { attempts: { increment: 1 } } });
    return false;
  }
  await db.phoneCode.deleteMany({ where: { phone } });
  return true;
}
