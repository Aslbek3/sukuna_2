"use client";

import { useState } from "react";
import { checkTerms, MAX_MONTHS, MAX_PERCENT, MAX_TERMS, type InstallmentTerm } from "@/lib/installments";

type RowValue = { id: number; months: string; percent: string };

const input = "mt-1 h-12 w-full rounded-2xl pop bg-porcelain px-3 text-base";
const btn = "h-10 shrink-0 rounded-full px-4 text-sm font-bold active:opacity-80";

// Bo'sh katak 0 deb olinmasin: foiz unutilsa, saqlab bo'lmaydi
const toNumber = (s: string) => (s.trim() ? Number(s.trim().replace(",", ".")) : NaN);

export function InstallmentEditor({ initial, onSave }: { initial: InstallmentTerm[]; onSave: (terms: InstallmentTerm[]) => void }) {
  const [rows, setRows] = useState<RowValue[]>(() =>
    initial.map((t, id) => ({ id, months: String(t.months), percent: String(t.percent).replace(".", ",") })),
  );
  const terms = checkTerms(rows.map((r) => ({ months: toNumber(r.months), percent: toNumber(r.percent) })));
  const changed = !terms || JSON.stringify(terms) !== JSON.stringify(initial);

  const edit = (id: number, patch: Partial<RowValue>) => setRows(rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  return (
    <div className="mt-6 sm:max-w-md">
      <p className="text-sm">
        Bo&apos;lib to&apos;lash shartlari: <b>{initial.length ? "kiritilgan" : "kiritilmagan"}</b>
      </p>
      <p className="mt-1 text-xs text-ink-soft">
        Hisob faqat «Telefonlar» bo&apos;limida bo&apos;lib to&apos;lash yoqilgan telefonlarda chiqadi. Ustama butun muddat uchun, boshlang&apos;ich to&apos;lovdan keyin qolgan summaga qo&apos;shiladi. Ustamasiz bo&apos;lsa, 0 yozing.
      </p>
      <ul className="mt-2 space-y-3">
        {rows.map((r) => (
          <li key={r.id} className="flex items-end gap-2">
            <label className="min-w-0 flex-1 text-xs text-ink-soft">
              Muddat, oy
              <input inputMode="numeric" value={r.months} onChange={(e) => edit(r.id, { months: e.target.value })} className={`${input} text-ink`} />
            </label>
            <label className="min-w-0 flex-1 text-xs text-ink-soft">
              Ustama, %
              <input inputMode="decimal" value={r.percent} onChange={(e) => edit(r.id, { percent: e.target.value })} className={`${input} text-ink`} />
            </label>
            <button
              type="button"
              aria-label={`${r.months || "Yangi"} oylik muddatni olib tashlash`}
              onClick={() => setRows(rows.filter((x) => x.id !== r.id))}
              className="pop h-12 w-12 shrink-0 rounded-2xl bg-porcelain text-lg font-bold"
            >
              ×
            </button>
          </li>
        ))}
      </ul>
      {!terms && (
        <p className="mt-2 text-xs text-ink-soft">
          Muddat 1–{MAX_MONTHS} oy (takrorlanmasin), ustama 0–{MAX_PERCENT}% bo&apos;lishi kerak.
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {rows.length < MAX_TERMS && (
          <button
            type="button"
            onClick={() => setRows([...rows, { id: Math.max(-1, ...rows.map((r) => r.id)) + 1, months: "", percent: "" }])}
            className={`${btn} pop bg-porcelain`}
          >
            Muddat qo&apos;shish
          </button>
        )}
        {terms && changed && (
          <button type="button" onClick={() => onSave(terms)} className={`${btn} bg-accent text-on-accent`}>
            Saqlash
          </button>
        )}
      </div>
    </div>
  );
}
