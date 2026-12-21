"use client";

import { useState } from "react";
import { ProductImage } from "./product-image";

export function Gallery({ images, name }: { images: string[]; name: string }) {
  const [active, setActive] = useState(0);
  return (
    <div>
      <div className="aspect-square overflow-hidden rounded-none border border-ink bg-porcelain">
        <ProductImage src={images[active]} alt={name} className="h-full w-full p-6" />
      </div>
      {images.length > 1 && (
        <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto">
          {images.map((src, i) => (
            <button
              key={src + i}
              onClick={() => setActive(i)}
              aria-label={`${i + 1}-rasm`}
              aria-pressed={i === active}
              className={`h-16 w-16 shrink-0 overflow-hidden rounded-none border-2 bg-porcelain ${i === active ? "border-ink" : "border-line"}`}
            >
              <ProductImage src={src} alt="" className="h-full w-full p-1.5" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
