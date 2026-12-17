import { formatPrice } from "@/lib/format";

export function Price({ value, old, size = "md" }: { value: number; old?: number | null; size?: "sm" | "md" | "lg" | "xl" }) {
  const cls =
    size === "xl"
      ? "text-3xl sm:text-4xl md:text-3xl lg:text-4xl xl:text-5xl"
      : size === "lg"
        ? "text-2xl sm:text-3xl"
        : size === "sm"
          ? "text-xl"
          : "text-lg";
  return (
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <span className={`whitespace-nowrap font-display font-bold tracking-tight ${cls}`}>
        {formatPrice(value)} <span className="text-[0.55em] font-medium">so&apos;m</span>
      </span>
      {old && old > value ? (
        <span className="text-sm text-ink-soft line-through">{formatPrice(old)} so&apos;m</span>
      ) : null}
    </div>
  );
}
