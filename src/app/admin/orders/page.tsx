import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { formatDate, formatPrice, orderStatusLabels, paymentMethodLabels } from "@/lib/format";
import { formatPhone } from "@/lib/phone";
import { OrderStatusBadge, PaymentBadge } from "@/components/order-status";

const statuses = Object.keys(orderStatusLabels) as (keyof typeof orderStatusLabels)[];

export default async function AdminOrders({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireAdmin();
  const { status } = await searchParams;
  const filter = statuses.find((s) => s === status);
  const orders = await db.order.findMany({
    where: filter ? { status: filter } : {},
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  return (
    <div>
      <h1 className="font-display text-xl font-bold">Buyurtmalar</h1>
      <div className="mt-4 flex flex-wrap gap-2">
        <FilterLink href="/admin/orders" active={!filter}>Hammasi</FilterLink>
        {statuses.map((s) => (
          <FilterLink key={s} href={`/admin/orders?status=${s}`} active={filter === s}>{orderStatusLabels[s]}</FilterLink>
        ))}
      </div>
      {orders.length === 0 ? (
        <p className="mt-8 text-ink-soft">Bu bo&apos;limda buyurtma yo&apos;q.</p>
      ) : (
        <>
        <ul className="mt-6 divide-y divide-line border-y border-line md:hidden">
          {orders.map((o) => (
            <li key={o.id}>
              <Link href={`/admin/orders/${o.id}`} className="block py-4 active:bg-porcelain">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-semibold">№{o.number} · {o.customerName}</span>
                  <span className="font-semibold">{formatPrice(o.total)}</span>
                </div>
                <p className="mt-0.5 text-sm text-ink-soft">{formatPhone(o.phone)} · {formatDate(o.createdAt)}</p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <OrderStatusBadge status={o.status} />
                  <PaymentBadge status={o.paymentStatus} />
                  <span className="text-sm text-ink-soft">{paymentMethodLabels[o.paymentMethod]}</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-6 hidden overflow-x-auto md:block">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-line text-ink-soft">
              <tr>
                <th className="py-2 font-medium">№</th>
                <th className="py-2 font-medium">Mijoz</th>
                <th className="py-2 font-medium">Sana</th>
                <th className="py-2 font-medium">To&apos;lov</th>
                <th className="py-2 font-medium">Holat</th>
                <th className="py-2 text-right font-medium">Summa</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {orders.map((o) => (
                <tr key={o.id}>
                  <td className="py-3"><Link href={`/admin/orders/${o.id}`} className="font-semibold text-cobalt underline">{o.number}</Link></td>
                  <td className="py-3">{o.customerName}<span className="block text-ink-soft">{formatPhone(o.phone)}</span></td>
                  <td className="py-3">{formatDate(o.createdAt)}</td>
                  <td className="py-3">{paymentMethodLabels[o.paymentMethod]}<div className="mt-1"><PaymentBadge status={o.paymentStatus} /></div></td>
                  <td className="py-3"><OrderStatusBadge status={o.status} /></td>
                  <td className="py-3 text-right font-semibold">{formatPrice(o.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </>
      )}
    </div>
  );
}

function FilterLink({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link href={href} className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${active ? "border-ink bg-ink text-white" : "border-line hover:border-ink"}`}>
      {children}
    </Link>
  );
}
