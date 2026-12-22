"use client";

import { useState } from "react";
import { formatPrice } from "@/lib/format";
import { calcInstallment, type InstallmentTerm } from "@/lib/installments";

const downPresets = [0, 20, 30, 50];

const chip = (on: boolean) =>
  `h-11 rounded-full px-4 text-sm font-bold ${on ? "bg-accent text-on-accent" : "border border-line bg-paper text-ink"}`;

export function InstallmentCalculator({ price, terms }: { price: number; terms: InstallmentTerm[] }) {
  const [months, setMonths] = useState(terms[terms.length - 1].months);
  const [down, setDown] = useState(0);
  const term = terms.find((t) => t.months === months) ?? terms[0];
  const tooMuch = down >= price;
  const { monthly, last, markup, total } = calcInstallment(price, tooMuch ? 0 : down, term);

  return (
    <section aria-labelledby="installment-title" className="pop mt-6 rounded-3xl bg-porcelain p-4">
      <h2 id="installment-title" className="font-semibold">
        Bo&apos;lib to&apos;lash hisobi
      </h2>

      <p id="installment-term" className="mt-3 text-sm text-ink-soft">
        Muddat
      </p>
      <div role="group" aria-labelledby="installment-term" className="mt-2 flex flex-wrap gap-2">
        {terms.map((t) => (
          <button key={t.months} type="button" aria-pressed={t === term} onClick={() => setMonths(t.months)} className={chip(t === term)}>
            {t.months} oy
          </button>
        ))}
      </div>

      <label htmlFor="installment-down" className="mt-4 block text-sm text-ink-soft">
        Boshlang&apos;ich to&apos;lov, so&apos;m
      </label>
      <input
        id="installment-down"
        inputMode="numeric"
        autoComplete="off"
        value={down ? formatPrice(down) : ""}
        onChange={(e) => setDown(Number(e.target.value.replace(/\D/g, "").slice(0, 10)))}
        placeholder="0"
        aria-invalid={tooMuch}
        aria-describedby={tooMuch ? "installment-error" : undefined}
        className="mt-2 h-12 w-full rounded-2xl border border-line bg-paper px-3 text-base font-semibold"
      />
      <div className="mt-2 grid grid-cols-4 gap-2">
        {downPresets.map((p) => {
          // 1 000 so'mgacha yaxlitlanadi
          const value = Math.round((price * p) / 100 / 1000) * 1000;
          return (
            <button
              key={p}
              type="button"
              aria-pressed={down === value}
              aria-label={p ? `Narxning ${p} foizi` : "Boshlang'ich to'lovsiz"}
              onClick={() => setDown(value)}
              className={chip(down === value).replace("px-4", "px-0")}
            >
              {p}%
            </button>
          );
        })}
      </div>

      {tooMuch ? (
        <p id="installment-error" role="alert" className="mt-4 text-sm font-semibold">
          Boshlang&apos;ich to&apos;lov telefon narxidan kam bo&apos;lishi kerak.
        </p>
      ) : (
        <div aria-live="polite" className="mt-4 border-t border-line pt-4">
          <p className="text-sm text-ink-soft">Oyiga</p>
          <p className="font-display text-2xl font-bold tracking-tight text-accent">
            {formatPrice(monthly)} <span className="text-[0.6em] font-medium">so&apos;m</span>
          </p>
          <dl className="mt-3 space-y-2 text-sm">
            {last !== monthly && <Row label="Oxirgi oyda" value={`${formatPrice(last)} so'm`} />}
            <Row label={`Ustama (${String(term.percent).replace(".", ",")}%)`} value={`${formatPrice(markup)} so'm`} />
            <Row label="Jami to'lanadi" value={`${formatPrice(total)} so'm`} />
          </dl>
        </div>
      )}
      <p className="mt-3 text-xs text-ink-soft">Taxminiy hisob. Yakuniy shartlarni sotuvchi bilan kelishing.</p>
    </section>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-ink-soft">{label}</dt>
      <dd className="text-right font-semibold">{value}</dd>
    </div>
  );
}
