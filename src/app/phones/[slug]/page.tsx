import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getProductBySlug, getRelatedProducts } from "@/lib/products";
import { conditionLabels } from "@/lib/format";
import { Gallery } from "@/components/gallery";
import { Price } from "@/components/price";
import { AddToCart } from "@/components/add-to-cart";
import { ProductCard } from "@/components/product-card";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return { title: "Topilmadi" };
  return {
    title: product.name,
    description: product.description.slice(0, 160) || `${product.name} — narxi va xususiyatlari`,
    openGraph: { images: product.images.slice(0, 1) },
  };
}

export default function ProductPage({ params }: { params: Params }) {
  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <Suspense fallback={<div className="aspect-square max-w-xl animate-pulse rounded-[2rem] bg-porcelain" />}>
        <ProductDetails params={params} />
      </Suspense>
    </main>
  );
}

async function ProductDetails({ params }: { params: Params }) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();
  const related = await getRelatedProducts(product.brand, product.id);
  const telegram = process.env.NEXT_PUBLIC_TELEGRAM_URL;

  const specs: [string, string | null][] = [
    ["Brend", product.brand],
    ["Xotira", product.storage],
    ["Operativ xotira", product.ram],
    ["Rang", product.color],
    ["Holati", conditionLabels[product.condition]],
    ["Ekran", product.screen],
    ["Kamera", product.camera],
    ["Batareya", product.battery],
    ["Protsessor", product.processor],
  ];

  return (
    <>
      <nav className="text-sm text-ink-soft" aria-label="Yo'l">
        <Link href="/" className="inline-block py-2 hover:text-ink">Bosh sahifa</Link>
        <span className="mx-2">/</span>
        <Link href={`/?brand=${encodeURIComponent(product.brand)}#katalog`} className="inline-block py-2 hover:text-ink">{product.brand}</Link>
      </nav>

      <div className="mt-6 grid gap-10 md:grid-cols-2">
        <Gallery images={product.images} name={product.name} />

        <div>
          <h1 className="font-display text-2xl font-bold leading-tight tracking-tight sm:text-3xl">{product.name}</h1>
          <p className="mt-2 text-ink-soft">
            {[product.storage, product.ram && `${product.ram} RAM`, product.color, conditionLabels[product.condition]]
              .filter(Boolean)
              .join(", ")}
          </p>

          <div className="mt-6">
            <Price value={product.price} old={product.oldPrice} size="xl" />
          </div>
          <p className={`mt-2 font-semibold ${product.stock > 0 ? "text-turquoise" : "text-ink-soft"}`}>
            {product.stock > 0 ? `Sotuvda bor: ${product.stock} dona` : "Hozircha tugagan"}
          </p>

          <div className="mt-6">
            <AddToCart
              product={{
                id: product.id,
                slug: product.slug,
                name: product.name,
                price: product.price,
                image: product.images[0],
                stock: product.stock,
              }}
            />
          </div>
          {telegram && (
            <p className="mt-4 text-sm text-ink-soft">
              Savolingiz bormi?{" "}
              <a href={telegram} target="_blank" rel="noreferrer" className="font-semibold text-cobalt underline">
                Telegramda yozing
              </a>
            </p>
          )}

          <dl className="mt-8 divide-y divide-line border-y border-line">
            {specs
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 py-3 text-sm">
                  <dt className="text-ink-soft">{k}</dt>
                  <dd className="text-right font-semibold">{v}</dd>
                </div>
              ))}
          </dl>

          {product.description && (
            <div className="mt-8">
              <h2 className="font-semibold">Tavsif</h2>
              <p className="mt-2 max-w-prose whitespace-pre-line leading-relaxed text-ink-soft">{product.description}</p>
            </div>
          )}
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-16">
          <h2 className="font-display text-xl font-bold tracking-tight">Yana {product.brand} telefonlari</h2>
          <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-4">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
