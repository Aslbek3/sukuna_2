"use client";

import { useActionState } from "react";
import Link from "next/link";
import { register, type AuthState } from "@/app/actions/auth";
import { FormError, Input, SubmitButton } from "@/components/auth-ui";

export function RegisterForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(register, null);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <Input label="Ismingiz" name="name" autoComplete="name" required />
      <Input label="Telefon raqam" name="phone" type="tel" autoComplete="tel" placeholder="+998 90 123 45 67" required />
      <Input label="Email (ixtiyoriy)" name="email" type="email" autoComplete="email" />
      <Input label="Parol" name="password" type="password" autoComplete="new-password" minLength={8} required />
      <FormError message={state?.error} />
      <SubmitButton pending={pending}>Ro&apos;yxatdan o&apos;tish</SubmitButton>
      <p className="text-center text-sm text-ink-soft">
        Hisobingiz bormi?{" "}
        <Link href={`/login?next=${encodeURIComponent(next)}`} className="font-semibold text-cobalt underline">Kirish</Link>
      </p>
    </form>
  );
}
