import Link from "next/link";
import type { ProductCard as Card } from "@/lib/products";
import { ProductImage } from "./product-image";
import { Price } from "./price";

export function ProductCard({ product, showSeller = true }: { product: Card; showSeller?: boolean }) {
  const inStock = product.stock > 0;
  const discount = product.oldPrice && product.oldPrice > product.price;
  return (
    <Link href={`/phones/${product.slug}`} className="flex flex-col active:opacity-80">
      <div className="pop relative overflow-hidden rounded-3xl bg-porcelain p-2">
        <div className="media-bg aspect-[4/5] overflow-hidden rounded-2xl">
          <ProductImage src={product.images[0]} alt={product.name} className="h-full w-full p-4" />
        </div>
        <div className="absolute left-4 top-4 flex flex-col items-start gap-1">
          {product.condition === "USED" && (
            <span className="rounded-lg bg-porcelain px-2 py-0.5 text-xs font-bold text-accent">Ishlatilgan</span>
          )}
          {discount && <span className="rounded-lg bg-accent px-2 py-0.5 text-xs font-bold text-on-accent">Chegirma</span>}
        </div>
        {!inStock && (
          <span className="absolute inset-x-2 bottom-2 rounded-b-2xl bg-ink/85 py-1 text-center text-xs font-semibold text-paper">Tugagan</span>
        )}
      </div>
      <div className="mt-2 px-2">
        <p className="truncate text-xs text-ink-soft">{[product.storage, product.color].filter(Boolean).join(", ") || " "}</p>
        <h3 className="mt-0.5 line-clamp-2 text-sm font-extrabold leading-snug">{product.name}</h3>
        <div className="mt-1.5">
          <Price value={product.price} old={product.oldPrice} />
        </div>
        {showSeller && product.seller.name && <p className="mt-1 truncate text-xs font-semibold text-ink-soft">{product.seller.name}</p>}
      </div>
    </Link>
  );
}
