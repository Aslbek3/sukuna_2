import "server-only";
import { conditionLabels, formatPrice } from "./format";

// Admin paneldan sotildi/o'chirildi qilinganda kanal e'lonini yangilash (bot bilan bir xil ko'rinish). Xatolar yutiladi.
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

async function tg(method: string, body: Record<string, unknown>) {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) return false;
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

type PostProduct = {
  name: string;
  price: number;
  storage: string | null;
  color: string | null;
  condition: "NEW" | "USED";
  telegramMessageIds: number[];
};

export async function markChannelPost(p: PostProduct, sellerName: string | null, sold: boolean) {
  const channel = process.env.TELEGRAM_CHANNEL_ID?.trim();
  const first = p.telegramMessageIds[0];
  if (!channel || !first) return;
  const specs = [p.storage && `💾 ${esc(p.storage)}`, p.color && `🎨 ${esc(p.color)}`, `✨ ${conditionLabels[p.condition]}`]
    .filter(Boolean)
    .join("  ·  ");
  const caption = [
    ...(sold ? ["❌ <b>SOTILDI</b>", ""] : []),
    `📱 <b>${esc(p.name)}</b>`,
    specs,
    `💰 <b>${formatPrice(p.price)} so'm</b>`,
    ...(sellerName ? [`👤 Sotuvchi: <b>${esc(sellerName)}</b>`] : []),
  ].join("\n");
  // Tugmalar o'chadi (albomda tugma yo'q edi), matn yangilanadi
  await tg("editMessageCaption", {
    chat_id: channel,
    message_id: first,
    caption,
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: [] },
  });
}

export async function deleteChannelPosts(p: Pick<PostProduct, "telegramMessageIds">) {
  const channel = process.env.TELEGRAM_CHANNEL_ID?.trim();
  if (!channel) return;
  for (const id of p.telegramMessageIds) await tg("deleteMessage", { chat_id: channel, message_id: id });
}
