import Link from "next/link";

export default function NotFound() {
  return (
    <main className="px-6 py-24 text-center">
      <h1 className="font-display text-2xl font-bold">Topilmadi</h1>
      <p className="mt-3 text-ink-soft">Bu telefon sotuvdan olingan yoki manzil noto&apos;g&apos;ri.</p>
      <Link href="/" className="mt-6 inline-block rounded-2xl bg-accent px-6 py-3 font-semibold text-on-accent">
        Telefonlarga qaytish
      </Link>
    </main>
  );
}
