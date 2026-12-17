import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { formatDate, formatPrice } from "@/lib/format";
import { OrderStatusBadge, PaymentBadge } from "@/components/order-status";

export const metadata: Metadata = { title: "Buyurtmalarim" };

export default function AccountPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Buyurtmalarim</h1>
      <Suspense fallback={<div className="mt-8 h-64 animate-pulse rounded-3xl bg-porcelain" />}>
        <Orders />
      </Suspense>
    </main>
  );
}

async function Orders() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login?next=/account");
  const orders = await db.order.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { items: true } } },
  });
  if (orders.length === 0) {
    return (
      <div className="mt-8 rounded-3xl bg-porcelain p-10 text-center">
        <p className="font-semibold">Hali buyurtma bermagansiz.</p>
        <Link href="/#katalog" className="mt-4 inline-block font-semibold text-cobalt underline">Telefon tanlash</Link>
      </div>
    );
  }
  return (
    <ul className="mt-8 divide-y divide-line border-y border-line">
      {orders.map((o) => (
        <li key={o.id}>
          <Link href={`/orders/${o.id}`} className="flex flex-wrap items-center justify-between gap-3 py-4 hover:bg-porcelain/50">
            <div>
              <p className="font-semibold">Buyurtma №{o.number}</p>
              <p className="text-sm text-ink-soft">{formatDate(o.createdAt)}</p>
            </div>
            <div className="flex items-center gap-2">
              <OrderStatusBadge status={o.status} />
              <PaymentBadge status={o.paymentStatus} />
              <span className="ml-2 font-semibold">{formatPrice(o.total)} so&apos;m</span>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
