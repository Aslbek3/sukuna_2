"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

type Props = {
  name: string;
  isAdmin: boolean;
  signOutAction: () => Promise<void>;
};

// Telefonda joy tejash uchun hisob havolalari bitta menyuda
export function AccountDropdown({ name, isAdmin, signOutAction }: Props) {
  // Menyu faqat ochilgan sahifada ochiq turadi: sahifa almashsa o'zi yopiladi
  const pathname = usePathname();
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === pathname;
  const setOpen = (v: boolean) => setOpenAt(v ? pathname : null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpenAt(null);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpenAt(null);
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const item = "block w-full rounded-xl px-4 py-3 text-left text-sm font-semibold hover:bg-porcelain";

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex h-10 max-w-36 items-center gap-2 rounded-full px-1.5 text-sm sm:px-3 font-semibold text-ink-soft hover:bg-porcelain hover:text-ink"
      >
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-cobalt/10 text-xs font-bold text-cobalt">
          {(name.trim()[0] ?? "U").toUpperCase()}
        </span>
        <span className="hidden truncate sm:inline">{name || "Hisob"}</span>
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-12 z-40 w-56 rounded-2xl border border-line bg-white p-1.5 shadow-lg">
          {isAdmin && (
            <Link role="menuitem" href="/admin" className={`${item} text-cobalt`}>
              Admin panel
            </Link>
          )}
          <Link role="menuitem" href="/account" className={item}>
            Buyurtmalarim
          </Link>
          <form action={signOutAction}>
            <button role="menuitem" className={item}>
              Chiqish
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
