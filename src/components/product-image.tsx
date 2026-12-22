import Image from "next/image";

// sizes: rasm ekranda egallaydigan kenglik. Brauzer shunga mos kichik nusxani tanlaydi
export function ProductImage({
  src,
  alt,
  sizes,
  eager = false,
  className = "",
}: {
  src?: string;
  alt: string;
  sizes: string;
  eager?: boolean;
  className?: string;
}) {
  if (!src) {
    return (
      <div className={`grid place-items-center text-ink-soft/40 ${className}`} role="img" aria-label={alt}>
        <svg width="56" height="96" viewBox="0 0 56 96" fill="none" aria-hidden>
          <rect x="2" y="2" width="52" height="92" rx="10" stroke="currentColor" strokeWidth="4" />
          <rect x="20" y="8" width="16" height="4" rx="2" fill="currentColor" />
        </svg>
      </div>
    );
  }
  return (
    <Image
      src={src}
      alt={alt}
      width={800}
      height={1000}
      sizes={sizes}
      loading={eager ? "eager" : "lazy"}
      className={`object-contain ${className}`}
    />
  );
}
