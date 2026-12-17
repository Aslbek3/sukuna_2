import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="font-display text-3xl font-bold">Sahifa topilmadi</h1>
      <p className="mt-3 text-ink-soft">Bu telefon sotuvdan olingan yoki manzil noto&apos;g&apos;ri yozilgan.</p>
      <Link href="/" className="mt-6 inline-block rounded-2xl bg-cobalt px-6 py-3 font-semibold text-white">
        Bosh sahifaga qaytish
      </Link>
    </main>
  );
}
