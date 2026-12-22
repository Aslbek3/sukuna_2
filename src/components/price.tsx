import { formatPrice } from "@/lib/format";

export function Price({ value, old, size = "md" }: { value: number; old?: number | null; size?: "md" | "xl" }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
      <span className={`whitespace-nowrap font-display font-bold tracking-tight text-accent ${size === "xl" ? "text-3xl" : "text-[15px] max-[359px]:text-[13px]"}`}>
        {formatPrice(value)} <span className="text-[0.6em] font-medium">so&apos;m</span>
      </span>
      {old && old > value ? (
        <span className="text-xs text-ink-soft line-through">{formatPrice(old)}</span>
      ) : null}
    </div>
  );
}
