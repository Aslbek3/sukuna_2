import { Catalog, type SearchParams } from "@/components/catalog";

export default function HomePage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main className="px-4 pt-6">
      <h1 className="font-display text-2xl font-extrabold tracking-tight">
        Phone<span className="text-accent">Bazaar</span>
      </h1>
      <p className="mt-1 text-sm text-ink-soft">Tanlang va sotuvchiga to&apos;g&apos;ridan-to&apos;g&apos;ri yozing.</p>
      <Catalog basePath="/" searchParams={searchParams} />
    </main>
  );
}
