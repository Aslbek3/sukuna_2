import { Suspense } from "react";
import type { Metadata } from "next";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { clickEnabled, paymeEnabled } from "@/lib/payments/config";
import { CheckoutForm } from "./checkout-form";

export const metadata: Metadata = { title: "Buyurtma berish" };

export default function CheckoutPage() {
  return (
    <main className="mx-auto max-w-4xl px-4 py-10">
      <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Buyurtma berish</h1>
      <Suspense fallback={<div className="mt-8 h-96 animate-pulse rounded-3xl bg-porcelain" />}>
        <Checkout />
      </Suspense>
    </main>
  );
}

async function Checkout() {
  const session = await auth();
  const user = session?.user?.id
    ? await db.user.findUnique({ where: { id: session.user.id }, select: { name: true, phone: true } })
    : null;
  return (
    <CheckoutForm
      defaults={{ name: user?.name ?? "", phone: user?.phone ?? "" }}
      methods={{ click: clickEnabled(), payme: paymeEnabled() }}
    />
  );
}
