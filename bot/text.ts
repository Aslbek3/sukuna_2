// Kiritilgan qiymatlarni tahlil qilish (Telegram'ga bog'liq emas, alohida sinash mumkin)

// "12 500 000", "12.500.000", "12500000 so'm", "12,5 mln", "850 ming" -> so'mda butun son
export function parsePrice(input: string): number | null {
  const t = input.toLowerCase().replace(/so['ʻʼ‘’`]?m|сум|sum|uzs/g, "").trim();
  const mult = /(mln|million|млн)/.test(t) ? 1_000_000 : /(ming|тыс|k\b)/.test(t) ? 1_000 : 1;
  const numPart = t.replace(/(mln|million|млн|ming|тыс|k\b)/g, "").replace(/\s/g, "");
  let value: number;
  if (mult > 1) value = Number(numPart.replace(",", "."));
  else value = Number(numPart.replace(/[.,]/g, ""));
  if (!Number.isFinite(value) || value <= 0) return null;
  const result = Math.round(value * mult);
  return result >= 1000 && result <= 2_000_000_000 ? result : null;
}

// Telefon nomidan brendni taxmin qilish
const BRAND_HINTS: [RegExp, string][] = [
  [/\b(iphone|apple|ipad)\b/i, "Apple"],
  [/\b(samsung|galaxy)\b/i, "Samsung"],
  [/\b(xiaomi|redmi|poco|mi)\b/i, "Xiaomi"],
  [/\b(pixel|google)\b/i, "Google"],
  [/\b(honor)\b/i, "Honor"],
  [/\b(huawei)\b/i, "Huawei"],
  [/\b(realme)\b/i, "Realme"],
  [/\b(oppo)\b/i, "Oppo"],
  [/\b(vivo)\b/i, "Vivo"],
  [/\b(tecno)\b/i, "Tecno"],
  [/\b(infinix)\b/i, "Infinix"],
  [/\b(oneplus)\b/i, "OnePlus"],
  [/\b(nokia)\b/i, "Nokia"],
  [/\b(motorola|moto)\b/i, "Motorola"],
];

export function guessBrand(name: string): string | null {
  for (const [re, brand] of BRAND_HINTS) if (re.test(name)) return brand;
  return null;
}

// "/api/images/<id>" -> "<id>"
export function imageIdFromUrl(url: string): string | null {
  const m = /^\/api\/images\/([A-Za-z0-9_-]+)$/.exec(url);
  return m ? m[1] : null;
}

// Telegram username: "@name", "name" yoki "https://t.me/name" -> "name"
export function parseUsername(input: string): string | null {
  const v = input.trim().replace(/^https?:\/\/(t\.me|telegram\.me)\//i, "").replace(/^@/, "").replace(/[/?#].*$/, "");
  return /^[A-Za-z][A-Za-z0-9_]{4,31}$/.test(v) ? v : null;
}

const sameUsername = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

// Sotuvchi Telegram'da username'ini almashtirsa, bazadagisini ham yangilash kerakmi?
// stored: xaridorlar yozadigan username; seen: Telegram'dagi oxirgi ma'lum username ("" = yo'q edi, null = hali tekshirilmagan);
// current: Telegram'dagi hozirgi username ("" = yo'q).
// "follow": stored Telegram'dan olingan edi, demak yangisiga almashadi. "keep": qo'lda kiritilgan yoki o'zgarmagan.
// "ask": stored qo'lda kiritilganmi yoki eskirganmi bilib bo'lmaydi, sotuvchidan so'raladi.
export function usernameChange(stored: string, seen: string | null, current: string): "follow" | "keep" | "ask" {
  if (sameUsername(stored, current)) return "keep";
  if (seen === null) return stored ? "ask" : "follow";
  if (sameUsername(seen, current)) return "keep";
  return sameUsername(stored, seen) ? "follow" : "keep";
}
