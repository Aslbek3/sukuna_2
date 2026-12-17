import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthCard } from "@/components/auth-ui";
import { RegisterForm } from "./register-form";

export const metadata: Metadata = { title: "Ro'yxatdan o'tish" };

type SearchParams = Promise<{ next?: string }>;

export default function RegisterPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <AuthCard title="Ro'yxatdan o'tish">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-porcelain" />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </AuthCard>
  );
}

async function Form({ searchParams }: { searchParams: SearchParams }) {
  const { next = "/" } = await searchParams;
  return <RegisterForm next={next} />;
}
