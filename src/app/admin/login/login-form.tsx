"use client";

import { useActionState } from "react";
import { adminLogin, type AuthState } from "@/app/actions/auth";
import { FormError, Input, SubmitButton } from "@/components/auth-ui";

export function LoginForm() {
  const [state, action, pending] = useActionState<AuthState, FormData>(adminLogin, null);
  return (
    <form action={action} className="space-y-4">
      <Input label="Telefon raqam yoki email" name="login" autoComplete="username" placeholder="+998 90 123 45 67" required />
      <Input label="Parol" name="password" type="password" autoComplete="current-password" required />
      <FormError message={state?.error} />
      <SubmitButton pending={pending}>Kirish</SubmitButton>
    </form>
  );
}
