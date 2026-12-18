import { notFound } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { deleteProduct } from "@/app/actions/admin";
import { ProductForm } from "../product-form";

export default async function EditProduct({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const product = await db.product.findUnique({ where: { id } });
  if (!product) notFound();
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-xl font-bold">{product.name}</h1>
        {product.active && (
          <Link href={`/phones/${product.slug}`} className="text-sm font-semibold text-cobalt underline">Saytda ko&apos;rish</Link>
        )}
      </div>
      <ProductForm product={product} />
      <form action={deleteProduct} className="mt-10 border-t border-line pt-6">
        <input type="hidden" name="id" value={product.id} />
        <button className="text-sm font-semibold text-danger underline">Telefonni o&apos;chirish</button>
        <p className="mt-1 text-xs text-ink-soft">Vaqtincha yashirish uchun &quot;Saytda ko&apos;rsatish&quot; belgisini olib tashlang.</p>
      </form>
    </div>
  );
}
