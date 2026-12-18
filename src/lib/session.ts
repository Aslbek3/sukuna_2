import "server-only";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { db } from "./db";

// Admin huquqini har safar bazadan tekshiradi. Admin bo'lmaganga panel
// mavjud emasdek 404 ko'rsatiladi.
export async function requireAdmin() {
  const session = await auth();
  if (!session?.user?.id) notFound();
  const user = await db.user.findUnique({ where: { id: session.user.id }, select: { id: true, role: true, name: true } });
  if (user?.role !== "ADMIN") notFound();
  return user;
}
