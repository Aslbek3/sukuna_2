import { Suspense } from "react";
import Link from "next/link";
import { getBrands, getProducts, type ProductFilters } from "@/lib/products";
import { ProductCard } from "./product-card";
import { SearchBox } from "./search-box";

export type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function one(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v;
}

// Qidiruv + brend/holat/tartib filtrlari + telefonlar to'ri. 
export function Catalog({ basePath, searchParams }: { basePath: string; searchParams: SearchParams }) {
  return (
    <>
      <div className="mt-4">
        <Suspense fallback={<div className="h-12 rounded-full bg-porcelain pop" />}>
          <SearchBox basePath={basePath} />
        </Suspense>
      </div>
      <Suspense fallback={<Skeleton />}>
        <Results basePath={basePath} searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Results({ basePath, searchParams }: { basePath: string; searchParams: SearchParams }) {
  const sp = await searchParams;
  const filters: ProductFilters = {
    q: one(sp.q)?.trim() || undefined,
    brand: one(sp.brand) || undefined,
    sort: (["new", "cheap", "expensive"] as const).find((s) => s === one(sp.sort)),
    condition: (["NEW", "USED"] as const).find((c) => c === one(sp.condition)),
  };
  const requested = Number(one(sp.page));
  const [{ products, total, page, pages }, brands] = await Promise.all([
    getProducts(filters, Number.isSafeInteger(requested) ? requested : 1),
    getBrands(),
  ]);

  // Filtr o'zgarsa, sahifa raqami tushib qoladi: yangi ro'yxat birinchi sahifadan boshlanadi
  const href = (patch: Partial<Record<"q" | "brand" | "sort" | "condition" | "page", string | undefined>>) => {
    const next = new URLSearchParams();
    const merged = { q: filters.q, brand: filters.brand, sort: filters.sort, condition: filters.condition, ...patch };
    for (const [k, v] of Object.entries(merged)) if (v) next.set(k, v);
    const s = next.toString();
    return s ? `${basePath}?${s}` : basePath;
  };

  return (
    <>
      <div className="-mx-4 mt-3 flex gap-2 no-scrollbar overflow-x-auto px-4 pb-1" aria-label="Brendlar">
        <Chip href={href({ brand: undefined })} active={!filters.brand}>Hammasi</Chip>
        {brands.map((b) => (
          <Chip key={b.brand} href={href({ brand: b.brand })} active={filters.brand?.toLowerCase() === b.brand.toLowerCase()}>
            {b.brand} <span className="opacity-60">{b.count}</span>
          </Chip>
        ))}
      </div>
      <div className="-mx-4 mt-1 flex gap-4 no-scrollbar overflow-x-auto px-4 text-sm">
        <Pill href={href({ condition: undefined })} active={!filters.condition}>Barchasi</Pill>
        <Pill href={href({ condition: "NEW" })} active={filters.condition === "NEW"}>Yangi</Pill>
        <Pill href={href({ condition: "USED" })} active={filters.condition === "USED"}>Ishlatilgan</Pill>
        <span className="w-px shrink-0 bg-line" />
        <Pill href={href({ sort: undefined })} active={!filters.sort || filters.sort === "new"}>Yangilari</Pill>
        <Pill href={href({ sort: "cheap" })} active={filters.sort === "cheap"}>Arzonroq</Pill>
        <Pill href={href({ sort: "expensive" })} active={filters.sort === "expensive"}>Qimmatroq</Pill>
      </div>

      {filters.q && (
        <p className="mt-3 text-sm text-ink-soft">
          &laquo;{filters.q}&raquo;: {total} ta natija.{" "}
          <Link href={href({ q: undefined })} replace className="font-semibold text-ink underline">Tozalash</Link>
        </p>
      )}

      {products.length === 0 ? (
        <div className="pop mt-8 rounded-3xl bg-porcelain p-8 text-center">
          <p className="font-semibold">Bunday telefon topilmadi.</p>
          <p className="mt-1 text-sm text-ink-soft">Boshqa brend yoki so&apos;zni sinab ko&apos;ring.</p>
          <Link href={basePath} replace className="mt-4 inline-block font-semibold text-ink underline">Hammasini ko&apos;rsatish</Link>
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-x-3 gap-y-6">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}

      {pages > 1 && (
        <nav aria-label="Sahifalar" className="mt-8 flex items-center justify-between gap-3">
          <PageLink href={page > 1 ? href({ page: page > 2 ? String(page - 1) : undefined }) : null}>Oldingi</PageLink>
          <span className="text-sm text-ink-soft" aria-current="page">
            {page} / {pages}
          </span>
          <PageLink href={page < pages ? href({ page: String(page + 1) }) : null}>Keyingi</PageLink>
        </nav>
      )}
    </>
  );
}

function Chip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      replace
      scroll={false}
      aria-current={active ? "page" : undefined}
      className={`flex h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-bold ${
        active ? "bg-accent text-on-accent" : "pop bg-porcelain text-ink"
      }`}
    >
      {children}
    </Link>
  );
}

// href yo'q bo'lsa (birinchi yoki oxirgi sahifa), tugma o'chiq ko'rinadi
function PageLink({ href, children }: { href: string | null; children: React.ReactNode }) {
  const look = "pop flex h-11 min-w-28 items-center justify-center rounded-full bg-porcelain px-5 text-sm font-bold";
  if (!href) return <span aria-disabled="true" className={`${look} opacity-40`}>{children}</span>;
  return (
    <Link href={href} replace className={`${look} text-ink active:opacity-80`}>
      {children}
    </Link>
  );
}

function Pill({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      replace
      scroll={false}
      aria-current={active ? "page" : undefined}
      className={`inline-flex h-10 shrink-0 items-center ${active ? "font-semibold text-ink underline decoration-accent decoration-[3px] underline-offset-4" : "text-ink-soft"}`}
    >
      {children}
    </Link>
  );
}

function Skeleton() {
  return (
    <div className="mt-6 grid grid-cols-2 gap-x-3 gap-y-6">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i}>
          <div className="aspect-[4/5] animate-pulse rounded-3xl bg-porcelain" />
          <div className="mt-3 h-4 w-2/3 rounded bg-porcelain" />
        </div>
      ))}
    </div>
  );
}
