// Kanal e'loni matni va kiritilgan qiymatlarni tahlil qilish (Telegram'ga bog'liq emas, alohida sinash mumkin)
import { formatPrice, conditionLabels } from "../src/lib/format";

export type AdFields = {
  name: string;
  brand: string;
  price: number;
  storage?: string | null;
  color?: string | null;
  condition: "NEW" | "USED";
  description?: string | null;
};

export function escapeHtml(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// Telegram rasm izohi 1024 belgidan oshmasligi kerak (HTML teglarsiz hisoblanadi)
const CAPTION_LIMIT = 1024;

export function buildCaption(
  p: AdFields,
  opts: { sellerName?: string | null; appUrl?: string | null; sellerUsername?: string | null; sold?: boolean } = {},
) {
  const head: string[] = [];
  if (opts.sold) head.push("❌ <b>SOTILDI</b>", "");
  head.push(`📱 <b>${escapeHtml(p.name)}</b>`);
  const specs = [
    p.storage ? `💾 ${escapeHtml(p.storage)}` : null,
    p.color ? `🎨 ${escapeHtml(p.color)}` : null,
    `✨ ${conditionLabels[p.condition]}`,
  ].filter(Boolean);
  head.push(specs.join("  ·  "));
  head.push(`💰 <b>${formatPrice(p.price)} so'm</b>`);
  if (opts.sellerName) head.push(`👤 Sotuvchi: <b>${escapeHtml(opts.sellerName)}</b>`);

  const tail: string[] = [];
  if (opts.appUrl) tail.push(`📲 <a href="${escapeHtml(opts.appUrl)}">Mini App'da ko'rish</a>`);
  if (opts.sellerUsername && !opts.sold) tail.push(`✉️ Yozish: @${escapeHtml(opts.sellerUsername)}`);

  const plainLength = (html: string) => html.replace(/<[^>]+>/g, "").replace(/&(amp|lt|gt);/g, "x").length;
  const fixed = [...head, "", ...tail].join("\n");
  let description = (p.description ?? "").trim();
  if (description) {
    const room = CAPTION_LIMIT - plainLength(fixed) - 4;
    if (room < 20) description = "";
    else if (description.length > room) description = description.slice(0, room - 1).trimEnd() + "…";
  }
  return [...head, ...(description ? ["", escapeHtml(description)] : []), ...(tail.length ? ["", ...tail] : [])].join(
    "\n",
  );
}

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
