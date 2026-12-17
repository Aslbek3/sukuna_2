"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { loginWithGoogle, loginWithPassword, requestPhoneCode, type AuthState } from "@/app/actions/auth";
import { FormError, Input, SubmitButton } from "@/components/auth-ui";

type Props = { next: string; google: boolean; phone: boolean; smsDevMode: boolean; initialError?: string };

export function LoginForms({ next, google, phone, smsDevMode, initialError }: Props) {
  const [mode, setMode] = useState<"password" | "sms">("password");
  return (
    <div className="space-y-6">
      {phone && (
        <div className="grid grid-cols-2 rounded-2xl bg-porcelain p-1" role="tablist">
          <Tab active={mode === "password"} onClick={() => setMode("password")}>Parol bilan</Tab>
          <Tab active={mode === "sms"} onClick={() => setMode("sms")}>SMS kod bilan</Tab>
        </div>
      )}
      {mode === "password" ? <PasswordForm next={next} initialError={initialError} /> : <SmsForm next={next} devMode={smsDevMode} />}

      {google && (
        <form action={loginWithGoogle}>
          <input type="hidden" name="next" value={next} />
          <button className="flex w-full items-center justify-center gap-3 rounded-2xl border-2 border-line py-3 font-semibold hover:border-ink">
            <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
              <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/>
              <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
              <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/>
              <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/>
            </svg>
            Google orqali kirish
          </button>
        </form>
      )}

      <p className="text-center text-sm text-ink-soft">
        Hisobingiz yo&apos;qmi?{" "}
        <Link href={`/register?next=${encodeURIComponent(next)}`} className="font-semibold text-cobalt underline">
          Ro&apos;yxatdan o&apos;tish
        </Link>
      </p>
    </div>
  );
}

function Tab({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`rounded-xl py-2.5 text-sm font-semibold ${active ? "bg-white text-ink shadow-sm" : "text-ink-soft"}`}
    >
      {children}
    </button>
  );
}

function PasswordForm({ next, initialError }: { next: string; initialError?: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(loginWithPassword, null);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <Input label="Telefon raqam yoki email" name="login" autoComplete="username" placeholder="+998 90 123 45 67" required />
      <Input label="Parol" name="password" type="password" autoComplete="current-password" required />
      <FormError message={state?.error ?? initialError} />
      <SubmitButton pending={pending}>Kirish</SubmitButton>
    </form>
  );
}

function SmsForm({ next, devMode }: { next: string; devMode: boolean }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(requestPhoneCode, null);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <Input label="Telefon raqam" name="phone" type="tel" autoComplete="tel" placeholder="+998 90 123 45 67" defaultValue={state?.phone} required />
      {state?.codeSent && (
        <>
          <Input label="SMS kod" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required />
          <p className="text-sm text-ink-soft">
            Kod {state.phone} raqamiga yuborildi.
            {devMode && " (Sinov rejimi: kod server konsoliga chiqarildi.)"}
          </p>
        </>
      )}
      <FormError message={state?.error} />
      <SubmitButton pending={pending}>{state?.codeSent ? "Kirish" : "Kod yuborish"}</SubmitButton>
    </form>
  );
}
