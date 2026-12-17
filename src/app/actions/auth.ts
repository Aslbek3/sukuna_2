"use server";

import { AuthError } from "next-auth";
import { signIn } from "@/auth";

export type AuthState = { error?: string } | null;

export async function adminLogin(_prev: AuthState, formData: FormData): Promise<AuthState> {
  try {
    await signIn("admin", {
      login: formData.get("login"),
      password: formData.get("password"),
      redirectTo: "/admin",
    });
  } catch (e) {
    if (e instanceof AuthError) {
      const code = (e as AuthError & { code?: string }).code;
      return {
        error:
          code === "too_many_attempts"
            ? "Urinishlar ko'p bo'ldi. 15 daqiqadan keyin qayta urinib ko'ring."
            : "Login yoki parol noto'g'ri.",
      };
    }
    throw e;
  }
  return null;
}
