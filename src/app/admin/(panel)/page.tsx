import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { getSetting, TELEGRAM_KEY } from "@/lib/settings";
import { formatPrice } from "@/lib/format";

export default async function AdminHome() {
  await requireAdmin();
  const [total, inStock, hidden, lowStock, latest, telegram] = await Promise.all([
    db.product.count({ where: { active: true } }),
    db.product.count({ where: { active: true, stock: { gt: 0 } } }),
    db.product.count({ where: { active: false } }),
    db.product.findMany({
      where: { active: true, stock: { lte: 1 } },
      select: { id: true, name: true, stock: true, storage: true },
      orderBy: { stock: "asc" },
      take: 6,
    }),
    db.product.findMany({ orderBy: { createdAt: "desc" }, take: 5, select: { id: true, name: true, storage: true, price: true } }),
    getSetting(TELEGRAM_KEY),
  ]);

  return (
    <div className="space-y-10">
      {!telegram && (
        <Link href="/admin/settings" className="block rounded-3xl bg-saffron/25 p-5 font-semibold hover:bg-saffron/40">
          &quot;Admin bilan bog&apos;lanish&quot; tugmasi hozir saytda ko&apos;rinmayapti. Telegram username&apos;ni Sozlamalarda kiriting.
        </Link>
      )}
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Saytdagi telefonlar" value={String(total)} href="/admin/products" />
        <Stat label="Sotuvda bor" value={String(inStock)} />
        <Stat label="Yashirin" value={String(hidden)} />
      </div>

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

      <section>
        <h2 className="font-display text-lg font-bold">Oxirgi qo&apos;shilganlar</h2>
        <ul className="mt-3 divide-y divide-line border-y border-line">
          {latest.map((p) => (
            <li key={p.id} className="flex justify-between gap-4 py-3">
              <Link href={`/admin/products/${p.id}`} className="hover:text-cobalt">{p.name} {p.storage}</Link>
              <span className="font-semibold">{formatPrice(p.price)} so&apos;m</span>
            </li>
          ))}
        </ul>
      </section>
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
