"use client";

import { useState } from "react";
import type { SalesStats } from "@/lib/sales";

const periods: [keyof SalesStats, string][] = [
  ["recent", "30 kun"],
  ["all", "Hammasi"],
];

export function TopModels({ sales }: { sales: SalesStats }) {
  const [period, setPeriod] = useState<keyof SalesStats>("recent");
  const { total, top } = sales[period];
  const max = top[0]?.count ?? 1;

  return (
    <section className="pop mt-4 rounded-2xl bg-porcelain p-4 sm:max-w-2xl" aria-labelledby="top-models">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 id="top-models" className="font-bold">
          Ko&apos;p sotiladigan modellar
        </h2>
        <div className="flex gap-1">
          {periods.map(([k, label]) => (
            <button
              key={k}
              aria-pressed={period === k}
              onClick={() => setPeriod(k)}
              className={`h-10 rounded-full px-4 text-sm font-bold ${period === k ? "bg-accent text-on-accent" : "text-ink-soft"}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {top.length === 0 ? (
        <p className="mt-3 text-sm text-ink-soft">
          {period === "recent" ? "Oxirgi 30 kunda sotuv yo'q." : "Hali sotuv yo'q."} Telefonga «Sotildi» bosilsa, shu yerda sanaladi.
        </p>
      ) : (
        <>
          <ol className="mt-3 grid gap-3">
            {top.map((m, i) => (
              <li key={m.key} className="grid grid-cols-[1.5rem_1fr] text-sm">
                <span className="tabular-nums text-ink-soft">{i + 1}</span>
                <div className="min-w-0">
                  <div className="flex justify-between gap-3">
                    <span className="min-w-0 font-semibold break-words">{m.name}</span>
                    <span className="shrink-0 font-bold tabular-nums">{m.count} ta</span>
                  </div>
                  <div className="mt-1.5 h-2 rounded-r bg-accent" style={{ width: `${(m.count / max) * 100}%` }} />
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-xs text-ink-soft">Jami {total} ta sotuv. Sotilgandan keyin o&apos;chirilgan telefonlar ham sanaladi.</p>
        </>
      )}
    </section>
  );
}
