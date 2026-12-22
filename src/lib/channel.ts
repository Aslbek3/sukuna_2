import "server-only";
import { db } from "./db";
import { getContactUsername } from "./contact";
import { buildCaption, channelButtons, miniAppLink, type AdFields } from "./channel-post";

// Admin paneldan sotildi/o'chirildi qilinganda kanal e'lonini yangilash (bot bilan bir xil ko'rinish). Xatolar yutiladi.

async function tg<T = unknown>(method: string, body: Record<string, unknown>): Promise<T | null> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) return null;
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
    return res.ok ? ((await res.json()) as { result: T }).result : null;
  } catch {
    return null;
  }
}

// Bot username'i: e'londagi Mini App havolasi uchun (bot ham uni getMe'dan oladi)
let botUsername = "";
async function getBotUsername() {
  if (!botUsername) {
    const me = await tg<{ username?: string }>("getMe", {});
    botUsername = me?.username ?? "";
  }
  return botUsername || (process.env.NEXT_PUBLIC_BOT_USERNAME?.trim() ?? "");
}

type PostProduct = AdFields & {
  slug: string;
  telegramMessageIds: number[];
  seller: { username: string | null };
};

export async function markChannelPost(p: PostProduct, sold: boolean) {
  const channel = process.env.TELEGRAM_CHANNEL_ID?.trim();
  const first = p.telegramMessageIds[0];
  if (!channel || !first) return;
  const contact = (await getContactUsername(db)) ?? p.seller.username;
  const appUrl = miniAppLink(await getBotUsername(), process.env.MINIAPP_SHORT_NAME?.trim() ?? "", `p_${p.slug}`);
  await tg("editMessageCaption", {
    chat_id: channel,
    message_id: first,
    caption: buildCaption(p, { sellerUsername: contact, appUrl, sold }),
    parse_mode: "HTML",
    reply_markup: p.telegramMessageIds.length === 1 ? channelButtons(appUrl, contact, sold) : undefined,
  });
}

export async function deleteChannelPosts(p: Pick<PostProduct, "telegramMessageIds">) {
  const channel = process.env.TELEGRAM_CHANNEL_ID?.trim();
  if (!channel) return;
  for (const id of p.telegramMessageIds) await tg("deleteMessage", { chat_id: channel, message_id: id });
}
