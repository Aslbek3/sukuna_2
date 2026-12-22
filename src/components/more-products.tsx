"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ProductCard as Card } from "@/lib/products";
import { ProductCard } from "./product-card";

// Ro'yxatning davomi: xaridor pastga yaqinlashganda keyingi telefonlar o'zi qo'shiladi.
// shown: birinchi qismda chiqqan telefonlar. Orada yangi telefon qo'shilsa, ro'yxat siljiydi va takror kelishi mumkin.
export function MoreProducts({ query, shown }: { query: string; shown: string[] }) {
  const [products, setProducts] = useState<Card[]>([]);
  const [page, setPage] = useState(2);
  const [state, setState] = useState<"idle" | "error" | "end">("idle");
  const loading = useRef(false);
  const sentinel = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    if (loading.current) return;
    loading.current = true;
    try {
      const res = await fetch(`/api/products?${query ? `${query}&` : ""}page=${page}`);
      if (!res.ok) throw new Error(String(res.status));
      const next = (await res.json()) as { products: Card[]; hasMore: boolean };
      setProducts((old) => {
        const seen = new Set([...shown, ...old.map((p) => p.id)]);
        return [...old, ...next.products.filter((p) => !seen.has(p.id))];
      });
      setPage(page + 1);
      setState(next.hasMore ? "idle" : "end");
    } catch {
      setState("error");
    } finally {
      loading.current = false;
    }
  }, [query, page, shown]);

  // page o'zgarganda qayta kuzatiladi: qo'shilgan qism ekranni to'ldirmasa, keyingisi ham yuklanadi
  useEffect(() => {
    const el = sentinel.current;
    if (!el || state !== "idle") return;
    const observer = new IntersectionObserver(([e]) => e.isIntersecting && void load(), { rootMargin: "1200px" });
    observer.observe(el);
    return () => observer.disconnect();
  }, [load, state]);

  return (
    <>
      {products.map((p) => (
        <ProductCard key={p.id} product={p} />
      ))}
      {state !== "end" && (
        <div ref={sentinel} className="col-span-full min-h-6 text-center text-sm text-ink-soft">
          {state === "error" ? (
            <button onClick={() => setState("idle")} className="h-11 font-semibold text-ink underline">
              Yuklab bo&apos;lmadi. Qayta urinish
            </button>
          ) : (
            "Yuklanmoqda…"
          )}
        </div>
      )}
    </>
  );
}
