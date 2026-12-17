import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { formatPrice } from "@/lib/format";
import { ProductImage } from "@/components/product-image";

export default async function AdminProducts() {
  await requireAdmin();
  const products = await db.product.findMany({ orderBy: [{ active: "desc" }, { createdAt: "desc" }] });
  return (
    <div>
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-display text-xl font-bold">Telefonlar ({products.length})</h1>
        <Link href="/admin/products/new" className="rounded-2xl bg-cobalt px-5 py-3 font-semibold text-white hover:bg-cobalt-deep">
          Telefon qo&apos;shish
        </Link>
      </div>
      <div className="mt-6 overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-line text-ink-soft">
            <tr>
              <th className="py-2 font-medium">Telefon</th>
              <th className="py-2 font-medium">Narx</th>
              <th className="py-2 font-medium">Omborda</th>
              <th className="py-2 font-medium">Saytda</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {products.map((p) => (
              <tr key={p.id} className={p.active ? "" : "opacity-50"}>
                <td className="py-3">
                  <Link href={`/admin/products/${p.id}`} className="flex items-center gap-3 font-semibold hover:text-cobalt">
                    <ProductImage src={p.images[0]} alt="" className="h-12 w-10 rounded-lg bg-porcelain p-1" />
                    <span>
                      {p.name}
                      <span className="block font-normal text-ink-soft">{[p.storage, p.color].filter(Boolean).join(", ")}</span>
                    </span>
                  </Link>
                </td>
                <td className="py-3 font-semibold">{formatPrice(p.price)}</td>
                <td className={`py-3 font-semibold ${p.stock === 0 ? "text-danger" : ""}`}>{p.stock}</td>
                <td className="py-3">{p.active ? (p.featured ? "Ha, bannerda" : "Ha") : "Yashirin"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
