"use client";

import { useRouter, useSearchParams } from "next/navigation";

export function SearchBox({ basePath }: { basePath: string }) {
  const router = useRouter();
  const params = useSearchParams();
  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        const q = String(new FormData(e.currentTarget).get("q") ?? "").trim();
        const next = new URLSearchParams(params.toString());
        if (q) next.set("q", q);
        else next.delete("q");
        next.delete("page"); // yangi qidiruv birinchi sahifadan boshlanadi
        const s = next.toString();
        router.replace(s ? `${basePath}?${s}` : basePath, { scroll: false });
      }}
    >
      <label className="sr-only" htmlFor="search">Telefon qidirish</label>
      <input
        id="search"
        name="q"
        type="search"
        enterKeyHint="search"
        defaultValue={params.get("q") ?? ""}
        placeholder="iPhone 15, Galaxy S24, Redmi…"
        className="pop h-12 w-full rounded-full bg-porcelain px-5 text-base placeholder:text-ink-soft/70 focus:outline-none"
      />
    </form>
  );
}
