import Link from "next/link";

export const metadata = { title: "Admin panel", robots: { index: false } };

const links = [
  { href: "/admin", label: "Umumiy" },
  { href: "/admin/orders", label: "Buyurtmalar" },
  { href: "/admin/products", label: "Telefonlar" },
  { href: "/admin/products/new", label: "Telefon qo'shish" },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <nav className="-mx-4 flex gap-1 overflow-x-auto border-b border-line px-4 pb-3" aria-label="Admin bo'limlari">
        {links.map((l) => (
          <Link key={l.href} href={l.href} className="flex min-h-11 shrink-0 items-center rounded-full px-4 text-sm font-semibold text-ink-soft hover:bg-porcelain hover:text-ink">
            {l.label}
          </Link>
        ))}
      </nav>
      <div className="pt-8">{children}</div>
    </div>
  );
}
