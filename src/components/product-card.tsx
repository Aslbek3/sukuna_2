import Link from "next/link";
import type { ProductCard as Card } from "@/lib/products";
import { ProductImage } from "./product-image";
import { Price } from "./price";

export function ProductCard({ product, showSeller = true }: { product: Card; showSeller?: boolean }) {
  const inStock = product.stock > 0;
  const discount = product.oldPrice && product.oldPrice > product.price;
  return (
    <Link href={`/phones/${product.slug}`} className="flex flex-col active:opacity-80">
      <div className="relative aspect-[4/5] overflow-hidden rounded-none border border-ink bg-porcelain">
        <ProductImage src={product.images[0]} alt={product.name} className="h-full w-full p-4" />
        <div className="absolute left-2 top-2 flex flex-col items-start gap-1">
          {product.condition === "USED" && (
            <span className="rounded-none border border-ink bg-paper px-2 py-0.5 text-xs font-semibold text-ink">Ishlatilgan</span>
          )}
          {discount && <span className="rounded-none bg-ink px-2 py-0.5 text-xs font-bold text-paper">Chegirma</span>}
        </div>
        {!inStock && (
          <span className="absolute inset-x-0 bottom-0 bg-ink py-1 text-center text-xs font-semibold text-paper">Tugagan</span>
        )}
      </div>
      <div className="mt-2 px-1">
        <p className="truncate text-xs text-ink-soft">{[product.storage, product.color].filter(Boolean).join(", ") || " "}</p>
        <h3 className="mt-0.5 line-clamp-2 text-sm font-semibold leading-snug">{product.name}</h3>
        <div className="mt-1.5">
          <Price value={product.price} old={product.oldPrice} />
        </div>
        {showSeller && product.seller.name && <p className="mt-1 truncate text-xs font-semibold text-ink">{product.seller.name}</p>}
      </div>
    </Link>
  );
}
