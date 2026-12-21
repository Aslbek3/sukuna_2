import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getShopBySlug } from "@/lib/products";
import { Catalog, type SearchParams } from "@/components/catalog";
import { ChatButton } from "@/components/chat-button";
import { sellerChatUrl } from "@/lib/telegram";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const shop = await getShopBySlug((await params).slug);
  return { title: shop?.name ?? "Topilmadi" };
}

export default function ShopPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  return (
    <main className="px-4 pt-5">
      <Suspense fallback={<div className="h-24 animate-pulse rounded-none bg-porcelain" />}>
        <ShopBody params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function ShopBody({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const shop = await getShopBySlug((await params).slug);
  if (!shop) notFound();
  const chat = sellerChatUrl(shop.telegramUsername, `Salom! ${shop.name} do'konidan so'ramoqchi edim.`);
  return (
    <>
      <h1 className="font-display text-xl font-bold tracking-tight">{shop.name}</h1>
      {shop.description && <p className="mt-1 text-sm text-ink-soft">{shop.description}</p>}
      {chat && (
        <div className="mt-4">
          <ChatButton href={chat} label="Do'kon egasiga yozish" />
        </div>
      )}
      <Catalog basePath={`/shop/${shop.slug}`} searchParams={searchParams} shopId={shop.id} />
    </>
  );
}
