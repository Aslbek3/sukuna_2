"use client";

import { useRouter, useSearchParams } from "next/navigation";

export function SearchBox() {
  const router = useRouter();
  const params = useSearchParams();
  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        const q = String(new FormData(e.currentTarget).get("q") ?? "").trim();
        router.push(q ? `/?q=${encodeURIComponent(q)}#katalog` : "/#katalog");
      }}
    >
      <label className="sr-only" htmlFor="site-search">Telefon qidirish</label>
      <input
        id="site-search"
        name="q"
        defaultValue={params.get("q") ?? ""}
        placeholder="iPhone 15, Galaxy S24, Redmi…"
        className="h-11 w-full rounded-full border border-line bg-porcelain px-4 text-base sm:h-10 sm:text-sm placeholder:text-ink-soft/70 focus:border-cobalt focus:bg-white focus:outline-none"
      />
    </form>
  );
}
