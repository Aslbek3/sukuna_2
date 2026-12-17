import Link from "next/link";
import { auth, signOut } from "@/auth";

export async function UserMenu() {
  const session = await auth();
  const user = session?.user;
  if (!user) {
    return (
      <Link href="/login" className="rounded-full px-3 py-2 text-sm font-semibold text-ink-soft hover:bg-porcelain hover:text-ink">
        Kirish
      </Link>
    );
  }
  return (
    <div className="flex items-center gap-1">
      {user.role === "ADMIN" && (
        <Link href="/admin" className="rounded-full px-3 py-2 text-sm font-semibold text-cobalt hover:bg-porcelain">
          Admin
        </Link>
      )}
      <Link href="/account" className="rounded-full px-3 py-2 text-sm font-semibold text-ink-soft hover:bg-porcelain hover:text-ink">
        Buyurtmalarim
      </Link>
      <form
        action={async () => {
          "use server";
          await signOut({ redirectTo: "/" });
        }}
      >
        <button className="rounded-full px-3 py-2 text-sm font-semibold text-ink-soft hover:bg-porcelain hover:text-ink">
          Chiqish
        </button>
      </form>
    </div>
  );
}
