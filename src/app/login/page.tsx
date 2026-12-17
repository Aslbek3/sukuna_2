import { Suspense } from "react";
import type { Metadata } from "next";
import { googleEnabled } from "@/auth";
import { phoneLoginAvailable, smsEnabled } from "@/lib/sms";
import { AuthCard } from "@/components/auth-ui";
import { LoginForms } from "./login-forms";

export const metadata: Metadata = { title: "Kirish" };

type SearchParams = Promise<{ next?: string; error?: string }>;

export default function LoginPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <AuthCard title="Kirish">
      <Suspense fallback={<div className="h-72 animate-pulse rounded-3xl bg-porcelain" />}>
        <Forms searchParams={searchParams} />
      </Suspense>
    </AuthCard>
  );
}

async function Forms({ searchParams }: { searchParams: SearchParams }) {
  const { next = "/", error } = await searchParams;
  return (
    <LoginForms
      next={next}
      google={googleEnabled}
      phone={phoneLoginAvailable()}
      smsDevMode={!smsEnabled()}
      initialError={error ? "Kirishda xatolik yuz berdi. Qayta urinib ko'ring." : undefined}
    />
  );
}
