import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getInstallments, getProductBySlug, getRelatedProducts } from "@/lib/products";
import { conditionLabels } from "@/lib/format";
import { sellerChatUrl } from "@/lib/telegram";
import { BackButton } from "@/components/back-button";
import { Gallery } from "@/components/gallery";
import { Price } from "@/components/price";
import { ProductCard } from "@/components/product-card";
import { ChatButton } from "@/components/chat-button";
import { InstallmentCalculator } from "@/components/installment-calculator";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const product = await getProductBySlug((await params).slug);
  return { title: product?.name ?? "Topilmadi" };
}

export default function ProductPage({ params }: { params: Params }) {
  return (
    <main className="px-4 pt-4">
      <BackButton />
      <Suspense fallback={<div className="aspect-square animate-pulse rounded-xl bg-porcelain md:w-1/2" />}>
        <ProductDetails params={params} />
      </Suspense>
    </main>
  );
}

async function ProductDetails({ params }: { params: Params }) {
  const product = await getProductBySlug((await params).slug);
  if (!product) notFound();
  const [related, terms] = await Promise.all([getRelatedProducts(product.brand, product.id), getInstallments()]);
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

  const message = `Salom! ${product.name}${product.storage ? ` ${product.storage}` : ""}${product.color ? `, ${product.color}` : ""} haqida so'ramoqchi edim.`;
  const chat = sellerChatUrl(product.contact, message);

  return (
    <>
      {/* Keng ekranda: chapda rasm, o'ngda narx, tugma va ma'lumotlar */}
      <div className="md:grid md:grid-cols-2 md:items-start md:gap-8">
        <Gallery images={product.images} name={product.name} />

        <div>
          <h1 className="mt-5 md:mt-0 font-display text-xl font-bold leading-tight tracking-tight">{product.name}</h1>
          <p className="mt-1 text-sm text-ink-soft">
            {[product.storage, product.ram && `${product.ram} RAM`, product.color, conditionLabels[product.condition]]
              .filter(Boolean)
              .join(", ")}
          </p>

          <div className="mt-4">
            <Price value={product.price} old={product.oldPrice} size="xl" />
          </div>
          <p className={`mt-2 text-sm font-semibold ${inStock ? "text-ink" : "text-ink-soft line-through"}`}>
            {inStock ? "Sotuvda bor" : "Sotilgan"}
          </p>

          <div className="mt-4">
            {chat ? (
              <ChatButton href={chat} />
            ) : (
              <p className="rounded-xl bg-porcelain p-4 text-sm text-ink-soft">Aloqa manzili hali kiritilmagan.</p>
            )}
          </div>

          {inStock && product.installment && terms.length > 0 && <InstallmentCalculator price={product.price} terms={terms} />}

          <dl className="mt-6 pop divide-y divide-line rounded-3xl bg-porcelain px-4">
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

        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-10">
          <h2 className="font-display text-base font-bold tracking-tight">O&apos;xshash telefonlar</h2>
          <div className="mt-4 grid grid-cols-2 gap-x-3 gap-y-6 md:grid-cols-4 md:gap-x-4">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
