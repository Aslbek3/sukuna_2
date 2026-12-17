import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { formatDate, formatPrice } from "@/lib/format";
import { OrderStatusBadge, PaymentBadge } from "@/components/order-status";

async function loadStats() {
  const since = new Date(Date.now() - 30 * 24 * 3600 * 1000);
  return Promise.all([
    db.order.count({ where: { status: "NEW" } }),
    db.order.count({ where: { createdAt: { gte: since }, status: { not: "CANCELLED" } } }),
    db.order.aggregate({ _sum: { total: true }, where: { createdAt: { gte: since }, status: { not: "CANCELLED" } } }),
    db.product.findMany({ where: { active: true, stock: { lte: 1 } }, select: { id: true, name: true, stock: true, storage: true }, orderBy: { stock: "asc" }, take: 6 }),
    db.order.findMany({ orderBy: { createdAt: "desc" }, take: 8 }),
  ]);
}

export default async function AdminHome() {
  await requireAdmin();
  const [newOrders, monthOrders, revenue, lowStock, recent] = await loadStats();

  return (
    <div className="space-y-10">
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Yangi buyurtmalar" value={String(newOrders)} href="/admin/orders?status=NEW" />
        <Stat label="30 kunda buyurtmalar" value={String(monthOrders)} />
        <Stat label="30 kunda savdo" value={`${formatPrice(revenue._sum.total ?? 0)} so'm`} />
      </div>

      <section>
        <h2 className="font-display text-lg font-bold">So&apos;nggi buyurtmalar</h2>
        {recent.length === 0 ? (
          <p className="mt-3 text-ink-soft">Hali buyurtma yo&apos;q.</p>
        ) : (
          <ul className="mt-3 divide-y divide-line border-y border-line">
            {recent.map((o) => (
              <li key={o.id}>
                <Link href={`/admin/orders/${o.id}`} className="flex flex-wrap items-center justify-between gap-3 py-3 hover:bg-porcelain/50">
                  <span><b>№{o.number}</b> {o.customerName} <span className="text-sm text-ink-soft">{formatDate(o.createdAt)}</span></span>
                  <span className="flex items-center gap-2">
                    <OrderStatusBadge status={o.status} />
                    <PaymentBadge status={o.paymentStatus} />
                    <b className="ml-2">{formatPrice(o.total)}</b>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {lowStock.length > 0 && (
        <section>
          <h2 className="font-display text-lg font-bold">Tugayotgan telefonlar</h2>
          <ul className="mt-3 divide-y divide-line border-y border-line">
            {lowStock.map((p) => (
              <li key={p.id} className="flex justify-between py-3">
                <Link href={`/admin/products/${p.id}`} className="hover:text-cobalt">{p.name} {p.storage}</Link>
                <span className={p.stock === 0 ? "font-semibold text-danger" : "font-semibold"}>{p.stock} dona</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Stat({ label, value, href }: { label: string; value: string; href?: string }) {
  const body = (
    <>
      <p className="text-sm text-ink-soft">{label}</p>
      <p className="mt-1 font-display text-2xl font-bold">{value}</p>
    </>
  );
  return href ? (
    <Link href={href} className="rounded-3xl bg-porcelain p-5 hover:bg-line/60">{body}</Link>
  ) : (
    <div className="rounded-3xl bg-porcelain p-5">{body}</div>
  );
}
