export function ProductImage({ src, alt, className = "" }: { src?: string; alt: string; className?: string }) {
  if (!src) {
    return (
      <div className={`grid place-items-center bg-porcelain text-line ${className}`} role="img" aria-label={alt}>
        <svg width="56" height="96" viewBox="0 0 56 96" fill="none" aria-hidden>
          <rect x="2" y="2" width="52" height="92" rx="10" stroke="currentColor" strokeWidth="4" />
          <rect x="20" y="8" width="16" height="4" rx="2" fill="currentColor" />
        </svg>
      </div>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} loading="lazy" className={`object-contain ${className}`} />;
}
