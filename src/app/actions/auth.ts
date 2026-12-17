"use server";

import bcrypt from "bcryptjs";
import { AuthError } from "next-auth";
import { z } from "zod";
import { signIn } from "@/auth";
import { db } from "@/lib/db";
import { normalizePhone } from "@/lib/phone";
import { issuePhoneCode } from "@/lib/phone-code";

export type AuthState = { error?: string; codeSent?: boolean; phone?: string } | null;

function safeNext(value: FormDataEntryValue | null) {
  const v = String(value ?? "/");
  return v.startsWith("/") && !v.startsWith("//") ? v : "/";
}

export async function loginWithPassword(_prev: AuthState, formData: FormData): Promise<AuthState> {
  try {
    await signIn("password", {
      login: formData.get("login"),
      password: formData.get("password"),
      redirectTo: safeNext(formData.get("next")),
    });
  } catch (e) {
    if (e instanceof AuthError) return { error: "Login yoki parol noto'g'ri." };
    throw e;
  }
  return null;
}

export async function requestPhoneCode(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const phone = normalizePhone(String(formData.get("phone") ?? ""));
  if (!phone) return { error: "Raqamni +998 90 123 45 67 ko'rinishida yozing." };
  if (formData.get("code")) {
    try {
      await signIn("phone-code", { phone, code: formData.get("code"), redirectTo: safeNext(formData.get("next")) });
    } catch (e) {
      if (e instanceof AuthError) return { error: "Kod noto'g'ri yoki muddati o'tgan.", codeSent: true, phone };
      throw e;
    }
    return null;
  }
  const res = await issuePhoneCode(phone);
  if (!res.ok) return { error: res.error, codeSent: true, phone };
  return { codeSent: true, phone };
}

export async function loginWithGoogle(formData: FormData) {
  await signIn("google", { redirectTo: safeNext(formData.get("next")) });
}

const registerSchema = z.object({
  name: z.string().trim().min(2, "Ismingizni yozing"),
  phone: z.string(),
  email: z.union([z.literal(""), z.email("Email noto'g'ri")]),
  password: z.string().min(8, "Parol kamida 8 ta belgidan iborat bo'lsin"),
});

export async function register(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = registerSchema.safeParse({
    name: formData.get("name"),
    phone: formData.get("phone"),
    email: String(formData.get("email") ?? "").trim().toLowerCase(),
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const phone = normalizePhone(parsed.data.phone);
  if (!phone) return { error: "Raqamni +998 90 123 45 67 ko'rinishida yozing." };
  const email = parsed.data.email || null;

  const taken = await db.user.findFirst({
    where: { OR: [{ phone }, ...(email ? [{ email }] : [])] },
  });
  if (taken) return { error: "Bu raqam yoki email bilan ro'yxatdan o'tilgan. Kirish sahifasidan foydalaning." };

  await db.user.create({
    data: { name: parsed.data.name, phone, email, passwordHash: await bcrypt.hash(parsed.data.password, 10) },
  });
  try {
    await signIn("password", { login: phone, password: parsed.data.password, redirectTo: safeNext(formData.get("next")) });
  } catch (e) {
    if (e instanceof AuthError) return { error: "Hisob yaratildi, lekin kirib bo'lmadi. Kirish sahifasidan urinib ko'ring." };
    throw e;
  }
  return null;
}
