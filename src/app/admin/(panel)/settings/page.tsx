import { requireAdmin } from "@/lib/session";
import { TELEGRAM_KEY, getSetting } from "@/lib/settings";
import { PasswordForm, SettingsForm } from "./settings-form";

export default async function AdminSettings() {
  await requireAdmin();
  const username = await getSetting(TELEGRAM_KEY);
  return (
    <div className="max-w-xl">
      <h1 className="font-display text-xl font-bold">Sozlamalar</h1>
      <SettingsForm username={username ?? ""} />
      <h2 className="mt-12 font-display text-lg font-bold">Admin paroli</h2>
      <PasswordForm />
    </div>
  );
}
