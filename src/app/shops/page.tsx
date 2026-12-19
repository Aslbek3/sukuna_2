import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { getShops } from "@/lib/products";

export const metadata: Metadata = { title: "Do'konlar" };

export default function ShopsPage() {
  return (
    <main className="px-4 pt-5">
      <h1 className="font-display text-xl font-bold tracking-tight">Do&apos;konlar</h1>
      <p className="mt-1 text-sm text-ink-soft">Do&apos;konni tanlang va uning telefonlarini ko&apos;ring.</p>
      <Suspense fallback={<div className="mt-5 h-24 animate-pulse rounded-3xl bg-porcelain" />}>
        <ShopList />
      </Suspense>
    </main>
  );
}

async function ShopList() {
  const shops = await getShops();
  if (shops.length === 0) {
    return <p className="mt-8 rounded-3xl bg-porcelain p-8 text-center text-ink-soft">Hozircha do&apos;konlar yo&apos;q.</p>;
  }
  return (
    <ul className="mt-5 flex flex-col gap-3">
      {shops.map((s) => (
        <li key={s.id}>
          <Link href={`/shop/${s.slug}`} className="flex items-center gap-4 rounded-3xl border border-line bg-white p-4 active:bg-porcelain">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-cobalt-deep font-display text-xl font-bold text-white">
              {s.name.slice(0, 1).toUpperCase()}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{s.name}</span>
              <span className="block text-sm text-ink-soft">
                {s.count > 0 ? `${s.count} ta telefon sotuvda` : "Hozircha telefon yo'q"}
              </span>
            </span>
            <span aria-hidden className="text-xl text-ink-soft">›</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
