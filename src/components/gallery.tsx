"use client";

import { useState } from "react";
import { ProductImage } from "./product-image";

export function Gallery({ images, name }: { images: string[]; name: string }) {
  const [active, setActive] = useState(0);
  return (
    <div>
      <div className="media-bg aspect-square overflow-hidden rounded-[2rem]">
        <ProductImage src={images[active]} alt={name} sizes="(max-width: 767px) 100vw, 544px" eager className="h-full w-full p-6" />
      </div>
      {images.length > 1 && (
        <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto">
          {images.map((src, i) => (
            <button
              key={src + i}
              onClick={() => setActive(i)}
              aria-label={`${i + 1}-rasm`}
              aria-pressed={i === active}
              className={`h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 bg-porcelain ${i === active ? "border-accent" : "border-transparent"}`}
            >
              <ProductImage src={src} alt="" sizes="64px" className="h-full w-full p-1.5" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
