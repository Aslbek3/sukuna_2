"use client";

import { useState } from "react";
import { ProductImage } from "./product-image";

export function Gallery({ images, name }: { images: string[]; name: string }) {
  const [active, setActive] = useState(0);
  return (
    <div>
      <div className="aspect-square overflow-hidden rounded-[2rem] bg-porcelain">
        <ProductImage src={images[active]} alt={name} className="h-full w-full p-8" />
      </div>
      {images.length > 1 && (
        <div className="mt-3 flex gap-2 overflow-x-auto">
          {images.map((src, i) => (
            <button
              key={src + i}
              onClick={() => setActive(i)}
              aria-label={`${i + 1}-rasm`}
              aria-pressed={i === active}
              className={`h-20 w-20 shrink-0 overflow-hidden rounded-2xl border-2 bg-porcelain ${
                i === active ? "border-cobalt" : "border-transparent"
              }`}
            >
              <ProductImage src={src} alt="" className="h-full w-full p-2" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
