// Kanal e'lonining matni va tugmalari. Bot ham, admin panel ham shu fayldan foydalanadi: e'lon ikkalasida bir xil chiqadi.
import { conditionLabels, formatPrice } from "./format";

export type AdFields = {
  name: string;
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

// Mini App havolasi: param berilsa, to'g'ridan-to'g'ri telefon sahifasini ochadi
export function miniAppLink(botUsername: string, shortName: string, param?: string) {
  if (!botUsername) return null;
  const base = shortName ? `https://t.me/${botUsername}/${shortName}` : `https://t.me/${botUsername}`;
  return param ? `${base}?startapp=${param}` : base;
}

// E'lon ostidagi tugmalar (faqat bitta rasmli e'londa bo'ladi: albomga tugma qo'yib bo'lmaydi)
export function channelButtons(appUrl: string | null, sellerUsername: string | null, sold: boolean) {
  const row: { text: string; url: string }[] = [];
  if (appUrl) row.push({ text: "📲 Mini App'da ochish", url: appUrl });
  if (sellerUsername && !sold) row.push({ text: "✉️ Sotuvchiga yozish", url: `https://t.me/${sellerUsername}` });
  return row.length ? { inline_keyboard: [row] } : undefined;
}
