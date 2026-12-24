"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { isEntry } from "@/lib/back";

// Telefon sahifasidagi "Ortga": ro'yxatning o'sha joyiga, tanlangan filtrlar bilan qaytaradi.
// Sahifa havoladan to'g'ridan-to'g'ri ochilgan bo'lsa, oddiy havola kabi bosh sahifaga olib boradi
export function BackButton() {
  const router = useRouter();
  return (
    <Link
      href="/"
      replace
      onClick={(e) => {
        if (e.ctrlKey || e.metaKey || e.shiftKey || isEntry()) return;
        e.preventDefault();
        router.back();
      }}
      className="pop glass-bar sticky top-[max(0.75rem,env(safe-area-inset-top))] z-20 mb-3 inline-flex h-11 items-center gap-1.5 rounded-full pl-3 pr-5 text-sm font-bold text-ink"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-5">
        <path d="M15 5l-7 7 7 7" />
      </svg>
      Ortga
    </Link>
  );
}
