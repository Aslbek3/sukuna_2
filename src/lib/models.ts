// Telefon nomlari qo'lda yoziladi: "iPhone 13", "Iphone13" va "Apple iPhone 13 128GB" bitta model deb sanalishi kerak
import { guessBrand } from "../../bot/text";

// Brend nomidan tashqari, ko'pincha tashlab yoziladigan so'zlar ("Galaxy A55" = "Samsung A55")
const FAMILY: Record<string, string> = { apple: "iphone", samsung: "galaxy" };

const RAM_AND_STORAGE = /(?<!\d)\d{1,2}\s*[/+]\s*\d{2,4}(?!\d)\s*(gb|гб)?/giu; // 8/256 GB
const STORAGE = /(?<!\d)\d{1,4}\s*(gb|tb|гб|тб)(?!\p{L})/giu; // 256 GB
const BARE_STORAGE = /(?<=\S[\s/]+)(64|128|256|512|1024)(?![\p{L}\d])/gu; // "iPhone 13 128"

// Nomdan xotirani olib tashlaydi: ro'yxatda shu ko'rinishda chiqadi
export function modelName(name: string) {
  const tidy = (s: string) => s.replace(/[\s/,(]+$/, "").replace(/\(\s*\)/g, "").replace(/\s+/g, " ").trim();
  const rest = name.replace(STORAGE, " ").replace(BARE_STORAGE, " ");
  const noRam = tidy(name.replace(RAM_AND_STORAGE, " ").replace(STORAGE, " ").replace(BARE_STORAGE, " "));
  // "iPhone 12/128": bu yerda 12 operativ xotira emas, model raqami
  return (/\d/.test(noRam) ? noRam : tidy(rest)) || name.trim();
}

// Bir xil modelning har xil yozilishi uchun bitta kalit
export function modelKey(name: string, brand: string) {
  const spaced = modelName(name).replace(/(\p{L})(\d)/gu, "$1 $2");
  const maker = (guessBrand(spaced) ?? brand).trim().toLowerCase();
  const skip = new Set([maker, FAMILY[maker]]);
  const model = spaced
    .toLowerCase()
    .replace(/\+/g, " plus ")
    .split(/[^\p{L}\d]+/u)
    .filter((w) => w && !skip.has(w))
    .join("");
  return `${maker}|${model}`;
}

export type ModelCount = { key: string; name: string; count: number };

// sales yangisidan eskisiga tartiblangan bo'lishi kerak: soni teng bo'lsa, yaqinda sotilgani oldinda turadi
export function rankModels(sales: { name: string; brand: string }[], limit: number): ModelCount[] {
  const groups = new Map<string, { count: number; names: Map<string, number> }>();
  for (const s of sales) {
    const key = modelKey(s.name, s.brand);
    const g = groups.get(key) ?? { count: 0, names: new Map<string, number>() };
    const name = modelName(s.name);
    g.count++;
    g.names.set(name, (g.names.get(name) ?? 0) + 1);
    groups.set(key, g);
  }
  return [...groups]
    .sort(([, a], [, b]) => b.count - a.count)
    .slice(0, limit)
    .map(([key, g]) => ({ key, name: [...g.names].sort((a, b) => b[1] - a[1])[0][0], count: g.count }));
}
