import { Catalog, type SearchParams } from "@/components/catalog";

export default function HomePage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main className="px-4 pt-5">
      <h1 className="font-display text-xl font-bold tracking-tight">Telefonlar</h1>
      <p className="mt-1 text-sm text-ink-soft">Barcha do&apos;konlardagi telefonlar bir joyda.</p>
      <Catalog basePath="/" searchParams={searchParams} />
    </main>
  );
}
