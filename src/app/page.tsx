import { Catalog, type SearchParams } from "@/components/catalog";

export default function HomePage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main className="px-4 pt-5">
      <h1 className="font-display text-3xl font-extrabold leading-[1.05] tracking-tight">
        Telefon <span className="text-accent">bozori</span>
      </h1>
      <p className="mt-2 text-sm text-ink-soft">Tanlang va sotuvchiga to&apos;g&apos;ridan-to&apos;g&apos;ri yozing.</p>
      <Catalog basePath="/" searchParams={searchParams} />
    </main>
  );
}
