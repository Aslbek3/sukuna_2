"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { cart, type CartItem } from "./cart-store";

export function AddToCart({ product }: { product: Omit<CartItem, "quantity"> }) {
  const router = useRouter();
  const [added, setAdded] = useState(false);

  if (product.stock <= 0) {
    return (
      <button disabled className="h-14 w-full rounded-2xl bg-line text-base font-semibold text-ink-soft">
        Hozircha sotuvda yo&apos;q
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      <button
        onClick={() => {
          cart.add(product);
          setAdded(true);
        }}
        className="h-14 sm:flex-1 rounded-2xl bg-cobalt text-base font-semibold text-white hover:bg-cobalt-deep"
      >
        {added ? "Savatga qo'shildi" : "Savatga qo'shish"}
      </button>
      <button
        onClick={() => {
          cart.add(product);
          router.push("/checkout");
        }}
        className="h-14 sm:flex-1 rounded-2xl border-2 border-ink text-base font-semibold text-ink hover:bg-ink hover:text-white"
      >
        Hozir buyurtma berish
      </button>
    </div>
  );
}
