import Link from "next/link";
import { auth, signOut } from "@/auth";
import { AccountDropdown } from "./account-dropdown";

export async function UserMenu() {
  const session = await auth();
  const user = session?.user;
  if (!user) {
    return (
      <Link href="/login" className="flex h-10 items-center rounded-full px-3 text-sm font-semibold text-ink-soft hover:bg-porcelain hover:text-ink">
        Kirish
      </Link>
    );
  }
  return (
    <AccountDropdown
      name={user.name ?? ""}
      isAdmin={user.role === "ADMIN"}
      signOutAction={async () => {
        "use server";
        await signOut({ redirectTo: "/" });
      }}
    />
  );
}
