import Link from "next/link";
import { auth } from "@/auth";

// Admin paneliga havola faqat kirgan adminga ko'rinadi. Boshqalarga hech narsa chiqmaydi.
export async function AdminLink() {
  const session = await auth();
  if (session?.user?.role !== "ADMIN") return null;
  return (
    <Link href="/admin" className="flex h-10 items-center rounded-full px-3 text-sm font-semibold text-cobalt hover:bg-porcelain">
      Admin
    </Link>
  );
}
