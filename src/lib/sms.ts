import "server-only";

// SMS yuborish Eskiz.uz orqali. ESKIZ_EMAIL va ESKIZ_PASSWORD berilmasa,
// ishlab chiqish rejimida kod server konsoliga chiqariladi.

export function smsEnabled() {
  return Boolean(process.env.ESKIZ_EMAIL && process.env.ESKIZ_PASSWORD);
}

export function phoneLoginAvailable() {
  return smsEnabled() || process.env.NODE_ENV !== "production";
}

let cachedToken: { value: string; at: number } | null = null;

async function eskizToken() {
  if (cachedToken && Date.now() - cachedToken.at < 20 * 24 * 3600 * 1000) {
    return cachedToken.value;
  }
  const body = new FormData();
  body.set("email", process.env.ESKIZ_EMAIL!);
  body.set("password", process.env.ESKIZ_PASSWORD!);
  const res = await fetch("https://notify.eskiz.uz/api/auth/login", { method: "POST", body });
  if (!res.ok) throw new Error(`Eskiz login xatosi: ${res.status}`);
  const json = (await res.json()) as { data?: { token?: string } };
  const token = json.data?.token;
  if (!token) throw new Error("Eskiz token qaytarmadi");
  cachedToken = { value: token, at: Date.now() };
  return token;
}

export async function sendSms(phone: string, message: string) {
  if (!smsEnabled()) {
    console.log(`[SMS ${phone}] ${message}`);
    return;
  }
  const token = await eskizToken();
  const body = new FormData();
  body.set("mobile_phone", phone.replace(/^\+/, ""));
  body.set("message", message);
  body.set("from", process.env.ESKIZ_FROM || "4546");
  const res = await fetch("https://notify.eskiz.uz/api/message/sms/send", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body,
  });
  if (!res.ok) throw new Error(`SMS yuborilmadi: ${res.status}`);
}
