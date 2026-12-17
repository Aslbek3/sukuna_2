import Link from "next/link";

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2" aria-label="Phone Bazaar bosh sahifa">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-cobalt font-display text-sm font-bold text-white">
        PB
      </span>
      <span className="font-display text-base font-bold tracking-tight text-ink">Phone Bazaar</span>
    </Link>
  );
}
