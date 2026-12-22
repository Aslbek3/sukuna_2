"use client";

import { useCallback, useEffect, useState, useSyncExternalStore, useTransition } from "react";
import { formatPrice } from "@/lib/format";
import { deletePhone, loadAdmin, setChannel, setHidden, setSold, updateSeller, type AdminData } from "./actions";

type Tab = "stats" | "phones" | "sellers" | "channel";
const tabs: [Tab, string][] = [
  ["stats", "Statistika"],
  ["phones", "Telefonlar"],
  ["sellers", "Sotuvchilar"],
  ["channel", "Kanal"],
];

const btn = "h-10 shrink-0 rounded-none border border-ink px-3 text-sm font-semibold active:bg-porcelain";

export function AdminApp() {
  // Serverda null, brauzerda Telegram bergan initData (bo'sh bo'lishi mumkin)
  const initData = useSyncExternalStore(
    () => () => {},
    () => window.Telegram?.WebApp?.initData ?? "",
    () => null,
  );
  const [data, setData] = useState<AdminData | null | undefined>(undefined);
  const [tab, setTab] = useState<Tab>("stats");
  const [q, setQ] = useState("");
  const [pending, start] = useTransition();

  const reload = useCallback(
    async (query: string) => {
      if (initData === null) return;
      setData(await loadAdmin(initData, query));
    },
    [initData],
  );

  useEffect(() => {
    if (initData === null) return;
    const t = setTimeout(() => void reload(q), q ? 250 : 0);
    return () => clearTimeout(t);
  }, [initData, q, reload]);

  if (data === undefined) return <p className="text-ink-soft">Yuklanmoqda…</p>;
  if (data === null || initData === null) return <p className="mt-10 text-center font-semibold">Ruxsat yo&apos;q</p>;

  const run = (fn: () => Promise<unknown>) =>
    start(async () => {
      await fn();
      await reload(q);
    });

  return (
    <div className={pending ? "opacity-70" : ""}>
      <h1 className="font-display text-xl font-bold tracking-tight">Admin</h1>
      <div className="-mx-4 mt-3 flex gap-2 no-scrollbar overflow-x-auto px-4 pb-1">
        {tabs.map(([k, label]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`h-10 shrink-0 rounded-none border border-ink px-4 text-sm font-semibold ${tab === k ? "bg-ink text-paper" : "bg-paper text-ink"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "stats" && (
        <section className="mt-4">
          <div className="grid grid-cols-2 gap-3">
            <Stat label="Sotuvda" value={data.stats.active} />
            <Stat label="Sotilgan" value={data.stats.sold} />
            <Stat label="Yashirin" value={data.stats.hidden} />
            <Stat label="Sotuvchilar" value={data.stats.sellers} />
          </div>
          <ul className="mt-4 divide-y divide-line border-y border-ink text-sm">
            {data.stats.perSeller.map((s, i) => (
              <li key={i} className="flex justify-between gap-3 py-3">
                <span className="truncate font-semibold">{s.name}</span>
                <span className="shrink-0 text-ink-soft">{s.active} sotuvda · {s.sold} sotilgan</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {tab === "phones" && (
        <section className="mt-4">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Telefon qidirish"
            className="h-12 w-full rounded-none border border-ink bg-paper px-3 text-base"
          />
          <ul className="mt-3 flex flex-col gap-3">
            {data.phones.map((p) => (
              <li key={p.id} className="border border-ink p-3">
                <p className="font-semibold">{p.name}</p>
                <p className="mt-0.5 text-sm text-ink-soft">
                  {formatPrice(p.price)} so&apos;m · {p.seller} · {!p.active ? "yashirin" : p.stock > 0 ? "sotuvda" : "sotilgan"}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button className={btn} onClick={() => run(() => setSold(initData, p.id, p.stock > 0))}>
                    {p.stock > 0 ? "Sotildi" : "Yana sotuvda"}
                  </button>
                  <button className={btn} onClick={() => run(() => setHidden(initData, p.id, p.active))}>
                    {p.active ? "Yashirish" : "Ko'rsatish"}
                  </button>
                  <button
                    className={btn}
                    onClick={() => {
                      if (confirm(`«${p.name}» o'chirilsinmi? Kanal e'loni ham o'chadi.`)) run(() => deletePhone(initData, p.id));
                    }}
                  >
                    O&apos;chirish
                  </button>
                </div>
              </li>
            ))}
            {data.phones.length === 0 && <li className="text-ink-soft">Telefon topilmadi.</li>}
          </ul>
        </section>
      )}

      {tab === "sellers" && (
        <section className="mt-4">
          <ul className="flex flex-col gap-3">
            {data.sellers.map((s) => (
              <SellerRow key={s.id + s.name + s.username} s={s} onChange={(patch) => run(() => updateSeller(initData, s.id, patch))} />
            ))}
            {data.sellers.length === 0 && <li className="text-ink-soft">Sotuvchi yo&apos;q.</li>}
          </ul>
          <p className="mt-4 text-sm text-ink-soft">Yangi sotuvchi havolasi botda: Boshqaruv bo&apos;limi.</p>
        </section>
      )}

      {tab === "channel" && (
        <section className="mt-4">
          <p className="text-sm">
            Kanalga e&apos;lon (hamma uchun): <b>{data.channelOn ? "yoqilgan" : "o'chirilgan"}</b>
          </p>
          <button className={`${btn} mt-3`} onClick={() => run(() => setChannel(initData, !data.channelOn))}>
            {data.channelOn ? "O'chirish" : "Yoqish"}
          </button>
        </section>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="border border-ink p-3">
      <p className="font-display text-2xl font-bold">{value}</p>
      <p className="text-sm text-ink-soft">{label}</p>
    </div>
  );
}

function SellerRow({
  s,
  onChange,
}: {
  s: AdminData["sellers"][number];
  onChange: (p: { active?: boolean; postToChannel?: boolean; name?: string; username?: string }) => void;
}) {
  const [name, setName] = useState(s.name);
  const [username, setUsername] = useState(s.username);
  const dirty = name !== s.name || username !== s.username;
  return (
    <li className="border border-ink p-3">
      <p className="text-sm text-ink-soft">
        {s.phones} ta telefon · {s.active ? "faol" : "o'chirilgan"}
        {s.placeholder ? " · botga kirmagan" : ""}
      </p>
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nomi" className="mt-2 h-11 w-full rounded-none border border-ink bg-paper px-3" />
      <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Telegram username" className="mt-2 h-11 w-full rounded-none border border-ink bg-paper px-3" />
      <div className="mt-2 flex flex-wrap gap-2">
        {dirty && <button className={`${btn} bg-ink text-paper`} onClick={() => onChange({ name, username })}>Saqlash</button>}
        <button className={btn} onClick={() => onChange({ postToChannel: !s.postToChannel })}>
          Kanal: {s.postToChannel ? "yoqiq" : "o'chiq"}
        </button>
        <button
          className={btn}
          onClick={() => {
            if (!s.active || confirm("Sotuvchi o'chirilsinmi? Telefonlari Mini App'dan yashiriladi.")) onChange({ active: !s.active });
          }}
        >
          {s.active ? "O'chirish" : "Qaytarish"}
        </button>
      </div>
    </li>
  );
}
