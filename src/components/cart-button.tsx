"use client";

import Link from "next/link";
import { cartCount, useCart } from "./cart-store";

export function CartButton() {
  const items = useCart();
  const count = cartCount(items);
  return (
    <Link
      href="/cart"
      className="relative inline-flex h-10 items-center gap-2 rounded-full bg-ink px-3 text-sm font-semibold text-white hover:bg-cobalt sm:px-4"
      aria-label={`Savat, ${count} ta mahsulot`}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        <path d="M6 7h12l-1 13H7L6 7Z" />
        <path d="M9 7a3 3 0 0 1 6 0" />
      </svg>
      <span className="hidden sm:inline">Savat</span>
      {count > 0 && (
        <span className="grid h-5 min-w-5 place-items-center rounded-full bg-saffron px-1 text-xs font-bold text-ink">
          {count}
        </span>
      )}
    </Link>
  );
}
