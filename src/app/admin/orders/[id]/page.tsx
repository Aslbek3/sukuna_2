import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { updateOrder } from "@/app/actions/admin";
import { formatDate, formatPrice, orderStatusLabels, paymentMethodLabels, paymentStatusLabels } from "@/lib/format";
import { formatPhone } from "@/lib/phone";

export default async function AdminOrder({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const order = await db.order.findUnique({
    where: { id },
    include: { items: true, transactions: { orderBy: { createdAt: "desc" } } },
  });
  if (!order) notFound();

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
      <div>
        <h1 className="font-display text-xl font-bold">Buyurtma №{order.number}</h1>
        <p className="text-sm text-ink-soft">{formatDate(order.createdAt)}</p>

        <dl className="mt-6 grid gap-4 text-sm sm:grid-cols-2">
          <div><dt className="text-ink-soft">Mijoz</dt><dd className="font-semibold">{order.customerName}</dd></div>
          <div>
            <dt className="text-ink-soft">Telefon</dt>
            <dd><a href={`tel:${order.phone}`} className="font-semibold text-cobalt underline">{formatPhone(order.phone)}</a></dd>
          </div>
          <div className="sm:col-span-2"><dt className="text-ink-soft">Manzil</dt><dd className="font-semibold">{order.address}</dd></div>
          {order.note && <div className="sm:col-span-2"><dt className="text-ink-soft">Izoh</dt><dd>{order.note}</dd></div>}
          <div><dt className="text-ink-soft">To&apos;lov usuli</dt><dd className="font-semibold">{paymentMethodLabels[order.paymentMethod]}</dd></div>
          {order.paidAt && <div><dt className="text-ink-soft">To&apos;langan</dt><dd className="font-semibold">{formatDate(order.paidAt)}</dd></div>}
        </dl>

        <ul className="mt-8 divide-y divide-line border-y border-line text-sm">
          {order.items.map((i) => (
            <li key={i.id} className="flex justify-between gap-4 py-3">
              <span>{i.name} × {i.quantity}</span>
              <span className="font-semibold">{formatPrice(i.price * i.quantity)}</span>
            </li>
          ))}
          <li className="flex justify-between py-3 font-display font-bold"><span>Jami</span><span>{formatPrice(order.total)} so&apos;m</span></li>
        </ul>

        {order.transactions.length > 0 && (
          <div className="mt-8">
            <h2 className="font-semibold">To&apos;lov tranzaksiyalari</h2>
            <ul className="mt-2 text-sm text-ink-soft">
              {order.transactions.map((t) => (
                <li key={t.id}>{t.provider} · {t.externalId} · holat {t.state}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <form action={updateOrder} className="h-fit space-y-4 rounded-3xl bg-porcelain p-6">
        <input type="hidden" name="id" value={order.id} />
        <label className="block">
          <span className="text-sm font-semibold">Buyurtma holati</span>
          <select name="status" defaultValue={order.status} className="mt-1.5 w-full rounded-xl border border-line bg-white px-3 py-3">
            {Object.entries(orderStatusLabels).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="text-sm font-semibold">To&apos;lov holati</span>
          <select name="paymentStatus" defaultValue={order.paymentStatus} className="mt-1.5 w-full rounded-xl border border-line bg-white px-3 py-3">
            {Object.entries(paymentStatusLabels).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <button className="w-full rounded-2xl bg-cobalt py-3 font-semibold text-white hover:bg-cobalt-deep">Saqlash</button>
        <p className="text-xs text-ink-soft">Bekor qilinganda telefonlar omborga qaytariladi.</p>
      </form>
    </div>
  );
}
