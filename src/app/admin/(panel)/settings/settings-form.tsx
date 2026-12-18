"use client";

import { useActionState } from "react";
import { changePassword, saveSettings, type SettingsState } from "@/app/actions/settings";

export function SettingsForm({ username }: { username: string }) {
  const [state, action, pending] = useActionState<SettingsState, FormData>(saveSettings, null);
  return (
    <form action={action} className="mt-6 space-y-4">
      <label className="block">
        <span className="text-sm font-semibold">Admin Telegram username</span>
        <input
          name="telegram"
          defaultValue={username}
          placeholder="@admin_nomi"
          autoCapitalize="none"
          autoCorrect="off"
          className="mt-1.5 w-full rounded-xl border border-line bg-white px-4 py-3 focus:border-cobalt focus:outline-none"
        />
        <span className="mt-1 block text-sm text-ink-soft">
          Saytdagi barcha &quot;Admin bilan bog&apos;lanish&quot; tugmalari shu lichkani ochadi. Bo&apos;sh qoldirsangiz, tugma saytdan yo&apos;qoladi.
        </span>
      </label>
      {state?.error && <p role="alert" className="rounded-xl bg-danger/10 p-3 text-sm font-medium text-danger">{state.error}</p>}
      {state?.saved && <p role="status" className="rounded-xl bg-turquoise/15 p-3 text-sm font-medium text-turquoise">Saqlandi.</p>}
      <button disabled={pending} className="rounded-2xl bg-cobalt px-6 py-3 font-semibold text-white hover:bg-cobalt-deep disabled:opacity-60">
        {pending ? "Saqlanmoqda…" : "Saqlash"}
      </button>
    </form>
  );
}

export function PasswordForm() {
  const [state, action, pending] = useActionState<SettingsState, FormData>(changePassword, null);
  const field = "mt-1.5 w-full rounded-xl border border-line bg-white px-4 py-3 focus:border-cobalt focus:outline-none";
  return (
    <form action={action} className="mt-6 space-y-4">
      <label className="block">
        <span className="text-sm font-semibold">Hozirgi parol</span>
        <input name="current" type="password" autoComplete="current-password" required className={field} />
      </label>
      <label className="block">
        <span className="text-sm font-semibold">Yangi parol</span>
        <input name="next" type="password" autoComplete="new-password" minLength={10} required className={field} />
        <span className="mt-1 block text-sm text-ink-soft">Kamida 10 ta belgi.</span>
      </label>
      {state?.error && <p role="alert" className="rounded-xl bg-danger/10 p-3 text-sm font-medium text-danger">{state.error}</p>}
      {state?.saved && <p role="status" className="rounded-xl bg-turquoise/15 p-3 text-sm font-medium text-turquoise">Parol almashtirildi.</p>}
      <button disabled={pending} className="rounded-2xl bg-ink px-6 py-3 font-semibold text-white hover:bg-cobalt disabled:opacity-60">
        {pending ? "Saqlanmoqda…" : "Parolni almashtirish"}
      </button>
    </form>
  );
}
