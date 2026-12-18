import { Suspense } from "react";
import Link from "next/link";
import { Logo } from "./logo";
import { AdminLink } from "./admin-link";
import { ContactButton } from "./contact-button";
import { SearchBox } from "./search-box";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:flex-nowrap">
        <Logo />
        <div className="order-last w-full sm:order-none sm:ml-6 sm:w-auto sm:flex-1">
          <Suspense fallback={<div className="h-10 rounded-full bg-porcelain" />}>
            <SearchBox />
          </Suspense>
        </div>
        <nav className="ml-auto flex items-center gap-2">
          <Suspense fallback={null}>
            <AdminLink />
          </Suspense>
          <Suspense fallback={null}>
            <ContactButton variant="header" label="Admin bilan bog'lanish" />
          </Suspense>
        </nav>
      </div>
    </header>
  );
}

export function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="rounded-full px-3 py-2 text-sm font-semibold text-ink-soft hover:bg-porcelain hover:text-ink">
      {children}
    </Link>
  );
}
