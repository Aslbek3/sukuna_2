import type { Metadata } from "next";
import { AuthCard } from "@/components/auth-ui";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Admin kirishi", robots: { index: false, follow: false } };

export default function AdminLoginPage() {
  return (
    <AuthCard title="Admin kirishi">
      <LoginForm />
    </AuthCard>
  );
}
