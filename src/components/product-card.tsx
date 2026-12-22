import Link from "next/link";
import type { ProductCard as Card } from "@/lib/products";
import { ProductImage } from "./product-image";
import { Price } from "./price";

export function ProductCard({ product, showShop = true, index = 0 }: { product: Card; showShop?: boolean; index?: number }) {
  const inStock = product.stock > 0;
  const discount = product.oldPrice && product.oldPrice > product.price;
  return (
    <Link href={`/phones/${product.slug}`} className="flex flex-col active:opacity-80">
      <div className="pop relative overflow-hidden rounded-2xl bg-porcelain">
        <div className={`aspect-[4/5] ${["bg-tint-1", "bg-tint-2", "bg-tint-3", "bg-tint-4"][index % 4]}`}>
          <ProductImage src={product.images[0]} alt={product.name} className="h-full w-full bg-transparent p-4" />
        </div>
        <div className="absolute left-2 top-2 flex flex-col items-start gap-1">
          {product.condition === "USED" && (
            <span className="rounded-lg border-2 border-ink bg-paper px-2 py-0.5 text-xs font-bold text-ink">Ishlatilgan</span>
          )}
          {discount && <span className="rounded-lg bg-accent px-2 py-0.5 text-xs font-bold text-on-accent">Chegirma</span>}
        </div>
        {!inStock && (
          <span className="absolute inset-x-0 bottom-0 bg-ink py-1 text-center text-xs font-semibold text-paper">Tugagan</span>
        )}
      </div>
      <div className="mt-3 px-1">
        <p className="truncate text-xs text-ink-soft">{[product.storage, product.color].filter(Boolean).join(", ") || " "}</p>
        <h3 className="mt-0.5 line-clamp-2 text-sm font-semibold leading-snug">{product.name}</h3>
        <div className="mt-1.5">
          <Price value={product.price} old={product.oldPrice} />
        </div>
        {showShop && <p className="mt-1 truncate text-xs font-semibold text-ink">{product.shop.name}</p>}
      </div>
    </Link>
  );
}
