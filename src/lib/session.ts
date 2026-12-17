import "server-only";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "./db";

export async function getCurrentUser() {
  const session = await auth();
  return session?.user ?? null;
}

// Admin huquqini har safar bazadan tekshiradi.
export async function requireAdmin() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login?next=/admin");
  const user = await db.user.findUnique({ where: { id: session.user.id }, select: { id: true, role: true, name: true } });
  if (user?.role !== "ADMIN") redirect("/");
  return user;
}
