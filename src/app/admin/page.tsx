import type { Metadata } from "next";
import { AdminApp } from "./admin-app";

export const metadata: Metadata = { title: "Admin" };

export default function AdminPage() {
  return (
    <main className="px-4 pt-5">
      <AdminApp />
    </main>
  );
}
