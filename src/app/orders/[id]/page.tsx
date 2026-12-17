import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { formatDate, formatPrice, paymentMethodLabels } from "@/lib/format";
import { formatPhone } from "@/lib/phone";
import { clickCheckoutUrl, clickEnabled, paymeCheckoutUrl, paymeEnabled } from "@/lib/payments/config";
import { OrderStatusBadge, PaymentBadge } from "@/components/order-status";

export const metadata: Metadata = { title: "Buyurtma", robots: { index: false } };

type Params = Promise<{ id: string }>;

export default function OrderPage({ params }: { params: Params }) {
  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-porcelain" />}>
        <OrderDetails params={params} />
      </Suspense>
    </main>
  );
}

async function OrderDetails({ params }: { params: Params }) {
  const { id } = await params;
  const order = await db.order.findUnique({ where: { id }, include: { items: true } });
  if (!order) notFound();

  const payUrl =
    order.paymentStatus === "PENDING" && order.status !== "CANCELLED"
      ? order.paymentMethod === "PAYME" && paymeEnabled()
        ? paymeCheckoutUrl(order.id, order.total)
        : order.paymentMethod === "CLICK" && clickEnabled()
          ? clickCheckoutUrl(order.id, order.total)
          : null
      : null;

  return (
    <>
      <div className="rounded-[2rem] bg-cobalt-deep p-8 text-white">
        <p className="text-white/70">Buyurtma №{order.number}</p>
        <h1 className="mt-1 font-display text-2xl font-bold leading-tight sm:text-3xl">
          {order.status === "CANCELLED" ? "Buyurtma bekor qilindi" : "Buyurtmangiz qabul qilindi"}
        </h1>
        {order.status !== "CANCELLED" && (
          <p className="mt-3 text-white/80">
            Operator {formatPhone(order.phone)} raqamiga qo&apos;ng&apos;iroq qilib, yetkazib berish vaqtini kelishadi.
          </p>
        )}
        {payUrl && (
          <a href={payUrl} className="mt-6 inline-block rounded-2xl bg-white px-6 py-3.5 font-semibold text-cobalt-deep hover:bg-saffron hover:text-ink">
            {paymentMethodLabels[order.paymentMethod]} orqali {formatPrice(order.total)} so&apos;m to&apos;lash
          </a>
        )}
      </div>

      <div className="mt-8 flex flex-wrap gap-2">
        <OrderStatusBadge status={order.status} />
        <PaymentBadge status={order.paymentStatus} />
      </div>

      <ul className="mt-6 divide-y divide-line border-y border-line">
        {order.items.map((i) => (
          <li key={i.id} className="flex justify-between gap-4 py-3">
            <span>{i.name} × {i.quantity}</span>
            <span className="shrink-0 font-semibold">{formatPrice(i.price * i.quantity)} so&apos;m</span>
          </li>
        ))}
        <li className="flex justify-between py-3 font-display font-bold">
          <span>Jami</span>
          <span>{formatPrice(order.total)} so&apos;m</span>
        </li>
      </ul>

      <dl className="mt-6 grid gap-3 text-sm sm:grid-cols-2">
        <div><dt className="text-ink-soft">Qabul qiluvchi</dt><dd className="font-semibold">{order.customerName}</dd></div>
        <div><dt className="text-ink-soft">Telefon</dt><dd className="font-semibold">{formatPhone(order.phone)}</dd></div>
        <div><dt className="text-ink-soft">Manzil</dt><dd className="font-semibold">{order.address}</dd></div>
        <div><dt className="text-ink-soft">To&apos;lov</dt><dd className="font-semibold">{paymentMethodLabels[order.paymentMethod]}</dd></div>
        <div><dt className="text-ink-soft">Sana</dt><dd className="font-semibold">{formatDate(order.createdAt)}</dd></div>
      </dl>

      <Link href="/" className="mt-10 inline-block font-semibold text-cobalt underline">Xaridni davom ettirish</Link>
    </>
  );
}
