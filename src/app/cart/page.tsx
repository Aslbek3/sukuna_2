"use client";

import Link from "next/link";
import { cart, cartTotal, useCart } from "@/components/cart-store";
import { ProductImage } from "@/components/product-image";
import { formatPrice } from "@/lib/format";

export default function CartPage() {
  const items = useCart();
  const total = cartTotal(items);

  return (
    <main className="mx-auto max-w-4xl px-4 py-10">
      <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Savat</h1>
      {items.length === 0 ? (
        <div className="mt-8 rounded-3xl bg-porcelain p-10 text-center">
          <p className="font-semibold">Savat hozircha bo&apos;sh.</p>
          <Link href="/#katalog" className="mt-4 inline-block rounded-2xl bg-cobalt px-6 py-3 font-semibold text-white">
            Telefon tanlash
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid gap-8 md:grid-cols-[1fr_300px]">
          <ul className="divide-y divide-line border-y border-line">
            {items.map((item) => (
              <li key={item.id} className="flex gap-4 py-4">
                <Link href={`/phones/${item.slug}`} className="h-24 w-20 shrink-0 overflow-hidden rounded-2xl bg-porcelain">
                  <ProductImage src={item.image} alt={item.name} className="h-full w-full p-2" />
                </Link>
                <div className="flex min-w-0 flex-1 flex-col">
                  <Link href={`/phones/${item.slug}`} className="font-semibold hover:text-cobalt">{item.name}</Link>
                  <p className="text-sm text-ink-soft">{formatPrice(item.price)} so&apos;m</p>
                  <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-2">
                    <div className="flex items-center rounded-full border border-line">
                      <button className="h-11 w-11 text-lg" aria-label="Kamaytirish" onClick={() => cart.setQuantity(item.id, item.quantity - 1)}>−</button>
                      <span className="w-8 text-center text-sm font-semibold" aria-live="polite">{item.quantity}</span>
                      <button
                        className="h-11 w-11 text-lg disabled:opacity-30"
                        aria-label="Ko'paytirish"
                        disabled={item.quantity >= item.stock}
                        onClick={() => cart.setQuantity(item.id, item.quantity + 1)}
                      >
                        +
                      </button>
                    </div>
                    <button className="min-h-11 px-1 text-sm text-ink-soft underline hover:text-danger" onClick={() => cart.remove(item.id)}>
                      O&apos;chirish
                    </button>
                  </div>
                </div>
                <p className="whitespace-nowrap text-right font-semibold">{formatPrice(item.price * item.quantity)}</p>
              </li>
            ))}
          </ul>
          <aside className="h-fit rounded-3xl bg-porcelain p-6">
            <p className="text-sm text-ink-soft">Jami</p>
            <p className="font-display text-2xl font-bold">{formatPrice(total)} so&apos;m</p>
            <Link href="/checkout" className="mt-5 block rounded-2xl bg-cobalt py-3.5 text-center font-semibold text-white hover:bg-cobalt-deep">
              Buyurtma berish
            </Link>
          </aside>
        </div>
      )}
    </main>
  );
}
