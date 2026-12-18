import Link from "next/link";
import type { ProductCard as Card } from "@/lib/products";
import { ProductImage } from "./product-image";
import { Price } from "./price";

export function ProductCard({ product }: { product: Card }) {
  const inStock = product.stock > 0;
  const discount = product.oldPrice && product.oldPrice > product.price;
  return (
    <Link href={`/phones/${product.slug}`} className="group flex flex-col">
      <div className="relative aspect-[4/5] overflow-hidden rounded-3xl bg-porcelain">
        <ProductImage
          src={product.images[0]}
          alt={product.name}
          className="h-full w-full p-6 transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <div className="absolute left-3 top-3 flex flex-col items-start gap-1">
          {product.condition === "USED" && (
            <span className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-ink">Ishlatilgan</span>
          )}
          {discount && (
            <span className="rounded-full bg-saffron px-2.5 py-1 text-xs font-bold text-ink">Chegirma</span>
          )}
        </div>
      </div>
      <div className="mt-3 px-1">
        <p className="text-sm text-ink-soft">
          {[product.storage, product.color].filter(Boolean).join(", ")}
        </p>
        <h3 className="mt-0.5 font-semibold leading-snug text-ink group-hover:text-cobalt">{product.name}</h3>
        <div className="mt-2">
          <Price value={product.price} old={product.oldPrice} />
        </div>
        <p className={`mt-1 text-sm font-medium ${inStock ? "text-turquoise" : "text-ink-soft"}`}>
          {inStock ? "Sotuvda bor" : "Tugagan"}
        </p>
      </div>
    </Link>
  );
}
