import { Suspense } from "react";
import Link from "next/link";
import { getBrands, getFeaturedProduct, getProducts, type ProductFilters } from "@/lib/products";
import { ProductCard } from "@/components/product-card";
import { ProductImage } from "@/components/product-image";
import { Price } from "@/components/price";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function HomePage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main>
      <Hero />
      <section id="katalog" className="mx-auto max-w-6xl scroll-mt-24 px-4 pt-14">
        <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Barcha telefonlar</h2>
        <Suspense fallback={<CatalogSkeleton />}>
          <Catalog searchParams={searchParams} />
        </Suspense>
      </section>
    </main>
  );
}

async function Hero() {
  "use cache";
  const featured = await getFeaturedProduct();
  const telegram = process.env.NEXT_PUBLIC_TELEGRAM_URL;

  return (
    <section className="tile-pattern text-white">
      <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-12 sm:py-16 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <h1 className="font-display text-3xl font-bold leading-[1.1] tracking-tight sm:text-5xl">
            Telegramda ko&apos;rgan telefoningiz shu yerda
          </h1>
          <p className="mt-5 max-w-md text-base text-white/80 sm:text-lg">
            Narxi, xotirasi, rangi va holati bir sahifada. Tanlang, buyurtma bering, biz qo&apos;ng&apos;iroq qilib
            tasdiqlaymiz.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="#katalog" className="rounded-2xl bg-white px-6 py-3.5 font-semibold text-cobalt-deep hover:bg-saffron hover:text-ink">
              Telefonlarni ko&apos;rish
            </a>
            {telegram && (
              <a
                href={telegram}
                target="_blank"
                rel="noreferrer"
                className="rounded-2xl border-2 border-white/40 px-6 py-3 font-semibold hover:border-white"
              >
                Telegram kanal
              </a>
            )}
          </div>
        </div>

        {featured && (
          <Link
            href={`/phones/${featured.slug}`}
            className="group grid min-w-0 grid-cols-[96px_1fr] items-center gap-4 rounded-[2rem] bg-white p-4 text-ink sm:grid-cols-[140px_1fr] sm:gap-5 sm:p-5"
          >
            <ProductImage src={featured.images[0]} alt={featured.name} className="aspect-[3/4] w-full rounded-2xl" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-turquoise">Haftaning taklifi</p>
              <p className="mt-1 text-lg font-semibold leading-snug group-hover:text-cobalt">{featured.name}</p>
              <p className="text-sm text-ink-soft">{[featured.storage, featured.color].filter(Boolean).join(", ")}</p>
              <div className="mt-3">
                <Price value={featured.price} old={featured.oldPrice} size="sm" />
              </div>
            </div>
          </Link>
        )}
      </div>
    </section>
  );
}

function one(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v;
}

async function Catalog({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const filters: ProductFilters = {
    q: one(sp.q)?.trim() || undefined,
    brand: one(sp.brand) || undefined,
    sort: (["new", "cheap", "expensive"] as const).find((s) => s === one(sp.sort)),
    condition: (["NEW", "USED"] as const).find((c) => c === one(sp.condition)),
  };
  const [products, brands] = await Promise.all([getProducts(filters), getBrands()]);

  const href = (patch: Partial<Record<keyof ProductFilters, string | undefined>>) => {
    const next = new URLSearchParams();
    const merged = { ...filters, ...patch };
    for (const [k, v] of Object.entries(merged)) if (v) next.set(k, String(v));
    const s = next.toString();
    return s ? `/?${s}#katalog` : "/#katalog";
  };

  return (
    <>
      <div className="mt-6 flex flex-col gap-4">
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" aria-label="Brendlar">
          <Chip href={href({ brand: undefined })} active={!filters.brand}>Hammasi</Chip>
          {brands.map((b) => (
            <Chip key={b.brand} href={href({ brand: b.brand })} active={filters.brand?.toLowerCase() === b.brand.toLowerCase()}>
              {b.brand} <span className="text-current/60">{b.count}</span>
            </Chip>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-x-5 text-sm">
          <span className="text-ink-soft">Holati:</span>
          <TextFilter href={href({ condition: undefined })} active={!filters.condition}>Barchasi</TextFilter>
          <TextFilter href={href({ condition: "NEW" })} active={filters.condition === "NEW"}>Yangi</TextFilter>
          <TextFilter href={href({ condition: "USED" })} active={filters.condition === "USED"}>Ishlatilgan</TextFilter>
          <span className="ml-0 text-ink-soft sm:ml-4">Tartib:</span>
          <TextFilter href={href({ sort: undefined })} active={!filters.sort || filters.sort === "new"}>Yangilari</TextFilter>
          <TextFilter href={href({ sort: "cheap" })} active={filters.sort === "cheap"}>Arzonroq</TextFilter>
          <TextFilter href={href({ sort: "expensive" })} active={filters.sort === "expensive"}>Qimmatroq</TextFilter>
        </div>
      </div>

      {filters.q && (
        <p className="mt-6 text-ink-soft">
          &laquo;{filters.q}&raquo; bo&apos;yicha {products.length} ta natija.{" "}
          <Link href={href({ q: undefined })} className="font-semibold text-cobalt underline">Qidiruvni tozalash</Link>
        </p>
      )}

      {products.length === 0 ? (
        <div className="mt-10 rounded-3xl bg-porcelain p-10 text-center">
          <p className="font-semibold">Bunday telefon topilmadi.</p>
          <p className="mt-1 text-ink-soft">Boshqa brend yoki so&apos;zni tanlab ko&apos;ring.</p>
          <Link href="/#katalog" className="mt-4 inline-block font-semibold text-cobalt underline">Barcha telefonlar</Link>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-3 lg:grid-cols-4">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </>
  );
}

function Chip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={active ? "page" : undefined}
      className={`flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold ${
        active ? "border-ink bg-ink text-white" : "border-line bg-white text-ink hover:border-ink"
      }`}
    >
      {children}
    </Link>
  );
}

function TextFilter({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={active ? "page" : undefined}
      className={`inline-flex min-h-9 items-center ${active ? "font-semibold text-ink underline decoration-cobalt decoration-2 underline-offset-4" : "text-ink-soft hover:text-ink"}`}
    >
      {children}
    </Link>
  );
}

function CatalogSkeleton() {
  return (
    <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-3 lg:grid-cols-4">
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i}>
          <div className="aspect-[4/5] animate-pulse rounded-3xl bg-porcelain" />
          <div className="mt-3 h-4 w-2/3 rounded bg-porcelain" />
          <div className="mt-2 h-5 w-1/2 rounded bg-porcelain" />
        </div>
      ))}
    </div>
  );
}
