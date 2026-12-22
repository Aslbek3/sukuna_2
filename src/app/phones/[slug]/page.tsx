import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getProductBySlug, getRelatedProducts } from "@/lib/products";
import { conditionLabels } from "@/lib/format";
import { sellerChatUrl } from "@/lib/telegram";
import { Gallery } from "@/components/gallery";
import { Price } from "@/components/price";
import { ProductCard } from "@/components/product-card";
import { ChatButton } from "@/components/chat-button";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const product = await getProductBySlug((await params).slug);
  return { title: product?.name ?? "Topilmadi" };
}

export default function ProductPage({ params }: { params: Params }) {
  return (
    <main className="px-4 pt-4">
      <Suspense fallback={<div className="aspect-square animate-pulse rounded-3xl bg-porcelain" />}>
        <ProductDetails params={params} />
      </Suspense>
    </main>
  );
}

async function ProductDetails({ params }: { params: Params }) {
  const product = await getProductBySlug((await params).slug);
  if (!product) notFound();
  const related = await getRelatedProducts(product.shopId, product.id);
  const inStock = product.stock > 0;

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

  const message = `Salom! ${product.name}${product.storage ? ` ${product.storage}` : ""}${product.color ? `, ${product.color}` : ""} (${product.shop.name}) haqida so'ramoqchi edim.`;
  const chat = sellerChatUrl(product.shop.telegramUsername, message);

  return (
    <>
      <Gallery images={product.images} name={product.name} />

      <h1 className="mt-5 font-display text-xl font-bold leading-tight tracking-tight">{product.name}</h1>
      <p className="mt-1 text-sm text-ink-soft">
        {[product.storage, product.ram && `${product.ram} RAM`, product.color, conditionLabels[product.condition]]
          .filter(Boolean)
          .join(", ")}
      </p>

      <div className="pop mt-4 inline-block rounded-xl bg-sun px-3 py-1 text-black">
        <Price value={product.price} old={product.oldPrice} size="xl" />
      </div>
      <p className={`mt-2 text-sm font-semibold ${inStock ? "text-ink" : "text-ink-soft line-through"}`}>
        {inStock ? "Sotuvda bor" : "Sotilgan"}
      </p>

      <Link href={`/shop/${product.shop.slug}`} className="mt-4 flex items-center gap-3 pop rounded-2xl bg-porcelain p-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent font-display font-bold text-on-accent">
          {product.shop.name.slice(0, 1).toUpperCase()}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-xs text-ink-soft">Sotuvchi</span>
          <span className="block truncate font-semibold">{product.shop.name}</span>
        </span>
        <span aria-hidden className="text-xl text-ink-soft">›</span>
      </Link>

      <div className="mt-4">
        {chat ? (
          <ChatButton href={chat} />
        ) : (
          <p className="rounded-2xl bg-porcelain p-4 text-sm text-ink-soft">Sotuvchining Telegram manzili hali kiritilmagan.</p>
        )}
      </div>

      <dl className="mt-6 divide-y divide-line border-y-2 border-ink">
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
        <div className="mt-6">
          <h2 className="font-semibold">Tavsif</h2>
          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink-soft">{product.description}</p>
        </div>
      )}

      {related.length > 0 && (
        <section className="mt-10">
          <h2 className="font-display text-base font-bold tracking-tight">Shu do&apos;kondan yana</h2>
          <div className="mt-4 grid grid-cols-2 gap-x-3 gap-y-6">
            {related.map((p, i) => (
              <ProductCard key={p.id} product={p} showShop={false} index={i} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
