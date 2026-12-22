// Telegram bot: sotuvchilar telefon qo'shadi -> Mini App'ga joylanadi va (yoqilgan bo'lsa) umumiy kanalga e'lon tushadi.
// Xaridorlar botda faqat Mini App tugmasini ko'radi.
// Ishga tushirish: npm run bot  (long polling, alohida jarayon)
import "dotenv/config";
import { randomBytes } from "node:crypto";
import { Bot, InlineKeyboard, Keyboard, GrammyError, type Context } from "grammy";
import type { InputMediaPhoto, Message } from "grammy/types";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Product, type Member } from "../src/generated/prisma/client";
import { slugify } from "../src/lib/slug";
import { formatPrice, conditionLabels } from "../src/lib/format";
import { buildCaption, channelButtons, escapeHtml, miniAppLink, type AdFields } from "../src/lib/channel-post";
import { guessBrand, imageIdFromUrl, parsePrice, parseUsername, usernameChange } from "./text";

// ---------- Sozlamalar (.env) ----------

function required(name: string) {
  const v = process.env[name]?.trim();
  if (!v) {
    console.error(`${name} .env faylida berilmagan. Bot ishga tushmaydi.`);
    process.exit(1);
  }
  return v;
}

const TOKEN = required("TELEGRAM_BOT_TOKEN");
// Bo'sh bo'lsa, kanalga e'lon qilish umuman ishlamaydi (faqat Mini App)
const CHANNEL_ID = process.env.TELEGRAM_CHANNEL_ID?.trim() ?? "";
// Superadminlar (sotuvchi havolasini beradi, kanal tugmasini boshqaradi). Qolganlar sotuvchi havolasi orqali sotuvchi bo'ladi.
const SUPERADMIN_IDS = new Set(
  required("TELEGRAM_ADMIN_IDS")
    .split(/[,\s]+/)
    .filter(Boolean)
    .map(Number)
    .filter(Number.isSafeInteger),
);
required("DATABASE_URL");
const MINIAPP_URL = (process.env.MINIAPP_URL || process.env.SITE_URL || "").replace(/\/+$/, "");
const MINIAPP_SHORT_NAME = process.env.MINIAPP_SHORT_NAME?.trim() ?? ""; // BotFather'da berilgan Mini App qisqa nomi (ixtiyoriy)
const SITE_INTERNAL_URL = (process.env.SITE_INTERNAL_URL || MINIAPP_URL).replace(/\/+$/, "");
const REVALIDATE_SECRET = process.env.REVALIDATE_SECRET ?? "";
// Faqat sinov uchun: soxta Telegram serveri manzili
const API_ROOT = (process.env.TELEGRAM_API_ROOT || "https://api.telegram.org").replace(/\/+$/, "");

const MAX_PHOTOS = 10;
const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
const CHANNEL_SETTING_KEY = "channelPosting"; // "off" bo'lsa, hamma sotuvchilar uchun kanalga e'lon o'chiq

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

// ---------- Rollar ----------

type Actor =
  | { kind: "super"; id: number }
  | { kind: "seller"; id: number; member: Member }
  | { kind: "buyer"; id: number };
type MyContext = Context & { actor: Actor };
type Staff = Exclude<Actor, { kind: "buyer" }>;

const bot = new Bot<MyContext>(TOKEN, { client: { apiRoot: API_ROOT } });

const findMember = (id: number) => db.member.findUnique({ where: { telegramId: BigInt(id) } });

// Superadmin huquqi faqat TELEGRAM_ADMIN_IDS dan keladi. Bazadagi SUPERADMIN roli huquq bermaydi:
// aks holda ro'yxatdan olib tashlangan odam superadmin bo'lib qolaverardi.
function actorFor(id: number, m: Member | null): Actor {
  if (SUPERADMIN_IDS.has(id)) return { kind: "super", id };
  if (m && m.role === "SELLER" && m.active && id > 0) return { kind: "seller", id, member: m };
  return { kind: "buyer", id };
}

const isStaff = (a: Actor): a is Staff => a.kind !== "buyer";

// Sotuvchi faqat o'zining narsasini boshqara oladi, superadmin hammasini
const canManage = (a: Actor, sellerId: bigint) => a.kind === "super" || (a.kind === "seller" && a.member.telegramId === sellerId);

// Superadmin ham telefon egasi bo'la olishi uchun Member qatori (birinchi marta kerak bo'lganda yaratiladi)
async function ensureSelf(ctx: MyContext) {
  const from = ctx.from!;
  return db.member.upsert({
    where: { telegramId: BigInt(from.id) },
    update: {},
    create: {
      telegramId: BigInt(from.id),
      role: "SUPERADMIN",
      username: from.username ?? null,
      telegramUsername: from.username ?? "",
      name: from.first_name,
    },
  });
}

// ---------- Mini App havolalari ----------

const miniAppHttps = /^https:\/\//.test(MINIAPP_URL) ? MINIAPP_URL : null;
let botUsername = "";

// Kanal/xabarlardagi havola: Mini App'ni to'g'ridan-to'g'ri telefon sahifasida ochadi
const appLink = (param?: string) => miniAppLink(botUsername, MINIAPP_SHORT_NAME, param);
const productLink = (slug: string) => appLink(`p_${slug}`);

// ---------- Umumiy kanal sozlamasi ----------

async function globalChannelOn() {
  const row = await db.setting.findUnique({ where: { key: CHANNEL_SETTING_KEY } });
  return row?.value !== "off";
}

async function setGlobalChannel(on: boolean) {
  await db.setting.upsert({
    where: { key: CHANNEL_SETTING_KEY },
    update: { value: on ? "on" : "off" },
    create: { key: CHANNEL_SETTING_KEY, value: on ? "on" : "off" },
  });
}

// Shu sotuvchi telefoni kanalga chiqadimi: kanal berilgan + umumiy tugma + sotuvchi tugmasi
async function channelAllowed(seller: Member) {
  return !!CHANNEL_ID && seller.postToChannel && (await globalChannelOn());
}

// ---------- Yangi telefon qo'shish suhbati ----------

type Step = "seller" | "photos" | "name" | "brand" | "price" | "storage" | "color" | "condition" | "description" | "confirm";
const ORDER: Step[] = ["seller", "photos", "name", "brand", "price", "storage", "color", "condition", "description", "confirm"];

type Draft = {
  step: Step;
  editing: boolean; // bitta maydonni tahrirlayapti: javobdan keyin tasdiqlashga qaytadi
  sellerId?: string; // Member.telegramId (matn ko'rinishida)
  photos: string[]; // Telegram file_id
  name?: string;
  brand?: string;
  price?: number;
  storage?: string | null;
  color?: string | null;
  condition?: "NEW" | "USED";
  description?: string | null;
  photoTimer?: ReturnType<typeof setTimeout>;
  publishing?: boolean;
  productId?: string; // bazaga yozilgan bo'lsa: "Qayta urinish" yangisini yaratmaydi
};

const drafts = new Map<number, Draft>();

// Matn kutilayotgan boshqa so'rovlar (sotuvchi nomi, username, joylangan telefon narxi va tavsifi)
type PromptBody =
  | { kind: "sellerName" | "sellerUsername"; sellerId: string }
  | { kind: "productPrice" | "productDescription"; productId: string };
type Prompt = PromptBody & { at: number };
const prompts = new Map<number, Prompt>();
const PROMPT_TTL_MS = 5 * 60 * 1000; // javob kutish 5 daqiqadan keyin o'z-o'zidan bekor bo'ladi

function setPrompt(uid: number, p: PromptBody) {
  prompts.set(uid, { ...p, at: Date.now() });
}

function getPrompt(uid: number) {
  const p = prompts.get(uid);
  if (p && Date.now() - p.at > PROMPT_TTL_MS) {
    prompts.delete(uid);
    return undefined;
  }
  return p;
}

// Menyu tugmasi yoki buyruq bosilsa, kutilayotgan javob (nom, username, narx, tavsif) bekor bo'ladi:
// aks holda keyingi oddiy matn (masalan qidiruv) noto'g'ri qabul qilinadi.
const MENU_LABELS = new Set(["➕ Yangi telefon", "📋 Ro'yxat", "👤 Profil", "⚙️ Boshqaruv"]);

const SKIP = "w:skip";

function menuFor(a: Actor) {
  const kb = new Keyboard().text("➕ Yangi telefon").text("📋 Ro'yxat").row().text("👤 Profil");
  if (a.kind === "super") kb.text("⚙️ Boshqaruv");
  if (miniAppHttps) kb.webApp("🛍 Mini App", miniAppHttps);
  return kb.resized().persistent();
}

function newDraft(sellerId?: string): Draft {
  return { step: sellerId ? "photos" : "seller", editing: false, sellerId, photos: [] };
}

function advance(d: Draft) {
  if (d.editing) d.step = "confirm";
  else d.step = ORDER[ORDER.indexOf(d.step) + 1] ?? "confirm";
}

function draftFields(d: Draft): AdFields {
  return {
    name: d.name ?? "",
    price: d.price ?? 0,
    storage: d.storage,
    color: d.color,
    condition: d.condition ?? "NEW",
    description: d.description,
  };
}

async function existingBrands(sellerId?: string) {
  const rows = await db.product.groupBy({
    by: ["brand"],
    where: sellerId ? { sellerId: BigInt(sellerId) } : {},
    orderBy: { _count: { brand: "desc" } },
    take: 8,
  });
  return rows.map((r) => r.brand);
}

async function ask(ctx: MyContext, d: Draft) {
  const kb = new InlineKeyboard();
  switch (d.step) {
    case "seller": {
      const self = await ensureSelf(ctx);
      const sellers = await db.member.findMany({
        where: { active: true, OR: [{ role: "SELLER" }, { telegramId: self.telegramId }] },
        orderBy: { createdAt: "asc" },
        take: 30,
      });
      const rows = sellers.map((m) => [
        InlineKeyboard.text(`${m.name ?? m.username ?? m.telegramId}${m.username ? ` (@${m.username})` : ""}`.slice(0, 60), `w:seller:${m.telegramId}`),
      ]);
      return ctx.reply("👤 Qaysi sotuvchi uchun telefon qo'shamiz?", { reply_markup: new InlineKeyboard(rows) });
    }
    case "photos":
      return ctx.reply(
        `📸 Telefon rasmlarini yuboring (1–${MAX_PHOTOS} ta, albom qilib yuborsa ham bo'ladi).\nBekor qilish: /bekor`,
        { reply_markup: { remove_keyboard: true } },
      );
    case "name":
      return ctx.reply("✍️ Telefon nomini yozing.\nMasalan: <i>iPhone 15 Pro Max</i>", { parse_mode: "HTML" });
    case "brand": {
      const guess = d.name ? guessBrand(d.name) : null;
      const options = [...new Set([guess, ...(await existingBrands(d.sellerId))].filter((b): b is string => !!b))].slice(0, 8);
      const rows = [];
      for (let i = 0; i < options.length; i += 2) {
        rows.push(options.slice(i, i + 2).map((b) => InlineKeyboard.text(b, `w:brand:${b}`.slice(0, 64))));
      }
      return ctx.reply("🏷 Brendini tanlang yoki yozing:", { reply_markup: new InlineKeyboard(rows) });
    }
    case "price":
      return ctx.reply("💰 Narxini so'mda yozing.\nMasalan: <i>12 500 000</i> yoki <i>12,5 mln</i>", {
        parse_mode: "HTML",
      });
    case "storage":
      ["64 GB", "128 GB", "256 GB", "512 GB", "1 TB"].forEach((v) => kb.text(v, `w:storage:${v}`));
      kb.row().text("⏭ O'tkazib yuborish", SKIP);
      return ctx.reply("💾 Xotirasi qancha? Tanlang yoki yozing (masalan <i>8/256 GB</i>):", {
        parse_mode: "HTML",
        reply_markup: kb,
      });
    case "color":
      kb.text("⏭ O'tkazib yuborish", SKIP);
      return ctx.reply("🎨 Rangini yozing:", { reply_markup: kb });
    case "condition":
      kb.text("✨ Yangi", "w:cond:NEW").text("♻️ Ishlatilgan", "w:cond:USED");
      return ctx.reply("Holati qanday?", { reply_markup: kb });
    case "description":
      kb.text("⏭ O'tkazib yuborish", SKIP);
      return ctx.reply("📝 Qo'shimcha ma'lumot yozing (batareya holati, komplekt, kafolat va h.k.).", { reply_markup: kb });
    case "confirm":
      return showPreview(ctx, d);
  }
}

async function showPreview(ctx: MyContext, d: Draft) {
  const seller = d.sellerId ? await db.member.findUnique({ where: { telegramId: BigInt(d.sellerId) } }) : null;
  if (!seller) return ctx.reply("Sotuvchi topilmadi. /bekor, so'ng qaytadan boshlang.");
  const caption = buildCaption(draftFields(d), {
    sellerName: seller.name,
    sellerUsername: seller.username,
    appUrl: appLink(),
  });
  const kb = new InlineKeyboard()
    .text("✅ E'lon qilish", "w:pub")
    .row()
    .text("✏️ Tahrirlash", "w:edit")
    .text("❌ Bekor qilish", "w:cancel");
  const toChannel = (await channelAllowed(seller)) ? "Kanalga ham tushadi." : "Kanalga tushmaydi (o'chirilgan).";
  await ctx.replyWithPhoto(d.photos[0], { caption, parse_mode: "HTML" });
  return ctx.reply(`Mini App'ga shunday joylanadi (${d.photos.length} ta rasm bilan). ${toChannel} Tasdiqlaysizmi?`, {
    reply_markup: kb,
  });
}

// ---------- Bazaga yozish va kanalga e'lon ----------

async function downloadPhoto(fileId: string) {
  const file = await bot.api.getFile(fileId);
  if (!file.file_path) throw new Error("Rasm faylini olib bo'lmadi");
  if (file.file_size && file.file_size > MAX_PHOTO_BYTES) throw new Error("Rasm juda katta (10 MB dan ortiq)");
  const res = await fetch(`${API_ROOT}/file/bot${TOKEN}/${file.file_path}`);
  if (!res.ok) throw new Error(`Rasmni yuklab bo'lmadi (${res.status})`);
  const data = Buffer.from(await res.arrayBuffer());
  return { data, mimeType: "image/jpeg" }; // Telegram rasmlari doim JPEG
}

async function uniqueSlug(d: Draft) {
  const base = slugify([d.name, d.storage, d.color].filter(Boolean).join(" ")) || "telefon";
  let slug = base;
  for (let n = 2; await db.product.findUnique({ where: { slug } }); n++) slug = `${base}-${n}`;
  return slug;
}

// Mini App keshini yangilash (aks holda yangi telefon 1 soatgacha kechikib chiqadi)
async function refreshApp() {
  if (!SITE_INTERNAL_URL || !REVALIDATE_SECRET) return false;
  try {
    const res = await fetch(`${SITE_INTERNAL_URL}/api/revalidate`, {
      method: "POST",
      headers: { "x-revalidate-secret": REVALIDATE_SECRET },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) console.error(`Mini App keshini yangilab bo'lmadi: ${res.status}`);
    return res.ok;
  } catch (e) {
    console.error("Mini App keshini yangilab bo'lmadi:", e instanceof Error ? e.message : e);
    return false;
  }
}

type ProductWithSeller = Product & { seller: Member };

const channelKeyboard = (p: ProductWithSeller, sold: boolean) => channelButtons(productLink(p.slug), p.seller.username, sold);

function captionFor(p: ProductWithSeller, sold = false) {
  return buildCaption(p, {
    sellerName: p.seller.name,
    sellerUsername: p.seller.username,
    appUrl: productLink(p.slug),
    sold,
  });
}

// Kanalga e'lon: 1 ta rasm bo'lsa tugmalar bilan, bir nechta bo'lsa albom (albomga tugma qo'yib bo'lmaydi)
async function postToChannel(p: ProductWithSeller, photoIds: string[]) {
  const caption = captionFor(p);
  if (photoIds.length === 1) {
    return [
      await bot.api.sendPhoto(CHANNEL_ID, photoIds[0], {
        caption,
        parse_mode: "HTML",
        reply_markup: channelKeyboard(p, false),
      }),
    ];
  }
  const media: InputMediaPhoto[] = photoIds.map((id, i) =>
    i === 0 ? { type: "photo", media: id, caption, parse_mode: "HTML" } : { type: "photo", media: id },
  );
  return bot.api.sendMediaGroup(CHANNEL_ID, media);
}

async function updateChannelPost(p: ProductWithSeller, sold: boolean) {
  const first = p.telegramMessageIds[0];
  if (!first || !CHANNEL_ID) return "none" as const;
  try {
    await bot.api.editMessageCaption(CHANNEL_ID, first, {
      caption: captionFor(p, sold),
      parse_mode: "HTML",
      reply_markup: p.telegramMessageIds.length === 1 ? channelKeyboard(p, sold) : undefined,
    });
    return "ok" as const;
  } catch (e) {
    if (e instanceof GrammyError && /not modified/i.test(e.description)) return "ok" as const;
    console.error("Kanal e'lonini tahrirlab bo'lmadi:", e instanceof Error ? e.message : e);
    return "failed" as const;
  }
}

const CHANNEL_NOTES = {
  ok: "✅ Mini App'da va kanalda yangilandi.",
  failed: "✅ Mini App'da yangilandi. ⚠️ Kanal e'lonini tahrirlab bo'lmadi.",
  none: "✅ Mini App'da yangilandi.",
};

// Joylangan telefonni o'zgartirib, Mini App va kanal e'lonini yangilaydi
async function updateProduct(ctx: MyContext, id: string, data: { price?: number; description?: string }) {
  const p = await db.product.update({ where: { id }, data, include: { seller: true } });
  await refreshApp();
  const channel = await updateChannelPost(p, p.stock === 0);
  const { text, kb } = productCard(p);
  await ctx.reply(`${text}\n\n${CHANNEL_NOTES[channel]}`, {
    parse_mode: "HTML",
    reply_markup: kb,
    link_preview_options: { is_disabled: true },
  });
}

// ---------- Sotuvchi username'ini yangilab turish ----------

const USERNAME_CHECK_MS = 60 * 60 * 1000;
const CHANNEL_EDIT_GAP_MS = 3000; // Telegram kanalda daqiqasiga taxminan 20 ta amalga ruxsat beradi
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Username o'zgarganda sotuvdagi telefonlarning kanal e'lonlarini ham yangilaydi (fonda, sekin)
async function refreshSellerPosts(sellerId: bigint) {
  if (!CHANNEL_ID) return;
  const rows = await db.product.findMany({
    where: { sellerId, stock: { gt: 0 }, telegramMessageIds: { isEmpty: false } },
    select: { id: true },
  });
  for (const [i, { id }] of rows.entries()) {
    if (i) await sleep(CHANNEL_EDIT_GAP_MS);
    // Kutish paytida sotilgan yoki o'zgargan bo'lishi mumkin: har safar yangisini o'qiymiz
    const p = await db.product.findUnique({ where: { id }, include: { seller: true } });
    if (p) await updateChannelPost(p, p.stock === 0);
  }
}

async function setUsername(id: bigint, username: string | null) {
  const m = await db.member.update({ where: { telegramId: id }, data: { username } });
  await refreshApp();
  refreshSellerPosts(id).catch((e) => console.error("Kanal e'lonlarini yangilab bo'lmadi:", e));
  return m;
}

// Telegram'dagi hozirgi username bilan solishtiradi. Qo'lda kiritilgan username'ga tegmaydi.
async function syncUsername(m: Member, current: string): Promise<Member> {
  if (m.telegramUsername === current) return m;
  const change = usernameChange(m.username ?? "", m.telegramUsername, current);
  const id = Number(m.telegramId);
  const notify = (text: string, kb?: InlineKeyboard) =>
    isStaff(actorFor(id, m)) ? bot.api.sendMessage(id, text, { reply_markup: kb }).catch(() => {}) : undefined;
  // Bir vaqtda kelgan ikki so'rovdan faqat bittasi o'tadi: xabar takrorlanmaydi
  const { count } = await db.member.updateMany({
    where: { telegramId: m.telegramId, telegramUsername: m.telegramUsername },
    data: { telegramUsername: current },
  });
  if (!count) return (await findMember(id)) ?? m;
  const seen = { ...m, telegramUsername: current };
  if (change === "follow") {
    const updated = await setUsername(m.telegramId, current || null);
    await notify(
      current
        ? `✅ Telegram username'ingiz yangilandi: endi xaridorlar @${current} ga yozadi.`
        : "⚠️ Telegram username'ingiz olib tashlangan, xaridorlar sizga yoza olmaydi. Telegram → Sozlamalar → Username'ni o'rnating.",
    );
    return updated;
  }
  if (change === "ask") {
    await notify(
      `⚠️ Xaridorlar hozir @${m.username} ga yozadi, sizning Telegram username'ingiz esa ${current ? `@${current}` : "yo'q"}.\nAgar @${m.username} endi sizniki bo'lmasa, uni ${current ? "almashtiring" : "👤 Profil orqali o'zgartiring"}.`,
      current ? new InlineKeyboard().text(`✅ @${current} ga almashtirish`, "un:own") : undefined,
    );
  }
  return seen;
}

// Botga uzoq vaqt yozmagan sotuvchilarning username'ini ham tekshirib turadi
async function checkUsernames() {
  const members = await db.member.findMany({ where: { active: true, telegramId: { gt: 0 } } });
  for (const m of members) {
    try {
      const chat = await bot.api.getChat(Number(m.telegramId));
      await syncUsername(m, chat.username ?? "");
    } catch (e) {
      // Botni bloklagan yoki akkauntini o'chirgan sotuvchi qolganlarga xalaqit bermasin
      console.warn(`Username'ni tekshirib bo'lmadi (${m.telegramId}):`, e instanceof Error ? e.message : e);
    }
    await sleep(100);
  }
}

function channelLink(m: Message) {
  return m.chat.type === "channel" && m.chat.username ? `https://t.me/${m.chat.username}/${m.message_id}` : null;
}

async function publish(ctx: MyContext, d: Draft) {
  const seller = d.sellerId ? await db.member.findUnique({ where: { telegramId: BigInt(d.sellerId) } }) : null;
  if (!seller) throw new Error("Sotuvchi topilmadi");
  const status = await ctx.reply("⏳ Joylanmoqda…");
  const editStatus = (text: string, extra: object = {}) =>
    ctx.api.editMessageText(status.chat.id, status.message_id, text, extra).catch(() => ctx.reply(text, extra));

  // 1) Rasmlarni yuklab, bazaga yozish (qayta urinishda telefon allaqachon yozilgan bo'lsa, qayta yaratilmaydi)
  let product: ProductWithSeller;
  const existing = d.productId ? await db.product.findUnique({ where: { id: d.productId }, include: { seller: true } }) : null;
  if (existing) product = existing;
  else {
    const imageIds: string[] = [];
    try {
      for (const fileId of d.photos) {
        const { data, mimeType } = await downloadPhoto(fileId);
        const img = await db.image.create({ data: { mimeType, data } });
        imageIds.push(img.id);
      }
      product = await db.product.create({
        data: {
          sellerId: seller.telegramId,
          slug: await uniqueSlug(d),
          name: d.name!,
          brand: d.brand!,
          price: d.price!,
          storage: d.storage ?? null,
          color: d.color ?? null,
          condition: d.condition ?? "NEW",
          description: d.description ?? "",
          stock: 1,
          images: imageIds.map((id) => `/api/images/${id}`),
        },
        include: { seller: true },
      });
    } catch (e) {
      // Yarim yuklangan rasmlar bazada qolib ketmasin
      if (imageIds.length) await db.image.deleteMany({ where: { id: { in: imageIds } } }).catch(() => {});
      throw e;
    }
    d.productId = product.id;
  }
  const refreshed = await refreshApp();

  // 2) Kanalga e'lon (faqat yoqilgan bo'lsa)
  let channelNote: string;
  if (product.telegramMessageIds.length) {
    channelNote = "📣 Kanalga allaqachon joylangan.";
  } else if (await channelAllowed(seller)) {
    try {
      const messages = await postToChannel(product, d.photos);
      product = await db.product.update({
        where: { id: product.id },
        data: { telegramMessageIds: messages.map((m) => m.message_id) },
        include: { seller: true },
      });
      const link = channelLink(messages[0]);
      channelNote = link ? `📣 Kanalga joylandi: ${link}` : "📣 Kanalga joylandi.";
    } catch (e) {
      const why = e instanceof GrammyError ? e.description : e instanceof Error ? e.message : String(e);
      channelNote = `⚠️ Kanalga joylab bo'lmadi: ${why}\nBot kanalda admin ekanini va TELEGRAM_CHANNEL_ID to'g'riligini tekshiring.`;
    }
  } else if (!CHANNEL_ID) {
    channelNote = "ℹ️ Kanal sozlanmagan, faqat Mini App'ga joylandi.";
  } else {
    channelNote = "ℹ️ Kanalga e'lon o'chirilgan, faqat Mini App'ga joylandi.";
  }

  const link = productLink(product.slug);
  const lines = [
    `✅ <b>${escapeHtml(product.name)}</b> (${escapeHtml(seller.name ?? "sotuvchi")}) Mini App'ga qo'shildi.`,
    link ? `📲 ${escapeHtml(link)}` : null,
    refreshed ? null : "ℹ️ Mini App'da bir oz kechikib ko'rinishi mumkin (REVALIDATE_SECRET sozlanmagan).",
    escapeHtml(channelNote),
  ].filter(Boolean);
  await editStatus(lines.join("\n"), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
  await ctx.reply("Yana telefon qo'shasizmi?", { reply_markup: menuFor(ctx.actor) });
}

// ---------- Ro'yxat va boshqaruv (sotildi / o'chirish) ----------

function shortPrice(n: number) {
  return n >= 1_000_000 ? `${(n / 1_000_000).toFixed(n % 1_000_000 ? 1 : 0).replace(".", ",")} mln` : formatPrice(n);
}

async function showList(ctx: MyContext, query?: string) {
  const a = ctx.actor;
  if (!isStaff(a)) return;
  const products = await db.product.findMany({
    where: {
      ...(a.kind === "seller" ? { sellerId: a.member.telegramId } : {}),
      ...(query ? { name: { contains: query, mode: "insensitive" as const } } : {}),
    },
    include: { seller: true },
    orderBy: { createdAt: "desc" },
    take: 20,
  });
  if (!products.length) {
    return ctx.reply(query ? `"${query}" bo'yicha telefon topilmadi.` : "Hozircha telefon yo'q.", {
      reply_markup: menuFor(a),
    });
  }
  const kb = new InlineKeyboard(
    products.map((p) => {
      const mark = !p.active ? "🚫" : p.stock > 0 ? "🟢" : "❌";
      const sellerTag = a.kind === "super" && p.seller.name ? ` [${p.seller.name}]` : "";
      const label = `${mark} ${p.name} ${p.storage ?? ""} · ${shortPrice(p.price)}${sellerTag}`.replace(/\s+/g, " ");
      return [InlineKeyboard.text(label, `p:${p.id}`)];
    }),
  );
  return ctx.reply(
    `${query ? `"${escapeHtml(query)}" bo'yicha` : "Oxirgi"} telefonlar (🟢 sotuvda, ❌ sotilgan, 🚫 yashirin).\nBirini tanlang:`,
    { reply_markup: kb, parse_mode: "HTML" },
  );
}

function productCard(p: ProductWithSeller) {
  const state = !p.active ? "🚫 Mini App'da yashirin" : p.stock > 0 ? `🟢 Sotuvda (${p.stock} dona)` : "❌ Sotilgan";
  const lines = [
    `<b>${escapeHtml(p.name)}</b>`,
    [p.storage, p.color, conditionLabels[p.condition]].filter(Boolean).map((s) => escapeHtml(s!)).join(" · "),
    `💰 ${formatPrice(p.price)} so'm`,
    `👤 ${escapeHtml(p.seller.name ?? "Sotuvchi")}${p.seller.username ? ` (@${escapeHtml(p.seller.username)})` : ""}`,
    state,
    p.telegramMessageIds.length ? "📣 Kanalda e'lon bor" : "📣 Kanalda e'lon yo'q",
  ];
  const link = productLink(p.slug);
  if (link) lines.push(`📲 ${escapeHtml(link)}`);
  const kb = new InlineKeyboard();
  if (p.stock > 0) kb.text("❌ Sotildi", `sold:${p.id}`);
  else kb.text("🔄 Yana sotuvda", `back:${p.id}`);
  kb.text("🗑 O'chirish", `del:${p.id}`);
  kb.row().text("💰 Narxini o'zgartirish", `ed:price:${p.id}`).text("📝 Tavsifini o'zgartirish", `ed:desc:${p.id}`);
  return { text: lines.join("\n"), kb };
}

async function editCard(ctx: MyContext, p: ProductWithSeller, note?: string) {
  const { text, kb } = productCard(p);
  await ctx
    .editMessageText(note ? `${text}\n\n${note}` : text, {
      parse_mode: "HTML",
      reply_markup: kb,
      link_preview_options: { is_disabled: true },
    })
    .catch(() => {});
}

// Mahsulotni olib, sotuvchi huquqini tekshiradi. Huquq bo'lmasa null.
async function loadProduct(ctx: MyContext, id: string) {
  const p = await db.product.findUnique({ where: { id }, include: { seller: true } });
  if (!p || !canManage(ctx.actor, p.sellerId)) return null;
  return p;
}

// ---------- Sotuvchi profili va boshqaruvi ----------

function sellerCard(m: Member, a: Actor) {
  const own = a.kind === "seller" || (a.kind === "super" && BigInt(a.id) === m.telegramId);
  const lines = [
    `👤 <b>${escapeHtml(m.name ?? "Nomsiz")}</b>${m.active ? "" : " (o'chirilgan)"}`,
    Number(m.telegramId) < 0 ? "ℹ️ Bu sotuvchi hali botga kirmagan (eski do'kondan ko'chirilgan)." : null,
    m.username
      ? `✉️ Xaridorlar yozadigan Telegram: @${escapeHtml(m.username)}`
      : "⚠️ Telegram username kiritilmagan: xaridor \"Sotuvchiga yozish\" tugmasini ko'rmaydi.",
    `📣 Kanalga e'lon (shu sotuvchi): ${m.postToChannel ? "✅ yoqilgan" : "⛔ o'chirilgan"}`,
  ].filter(Boolean);
  const kb = new InlineKeyboard()
    .text(m.postToChannel ? "⛔ Kanalga e'lonni o'chirish" : "✅ Kanalga e'lonni yoqish", `sl:ch:${m.telegramId}`)
    .row()
    .text("✏️ Telegram username", `sl:un:${m.telegramId}`)
    .text("✏️ Nomi", `sl:nm:${m.telegramId}`);
  if (a.kind === "super" && !own) {
    kb.row().text(m.active ? "🙈 O'chirish (telefonlari yashiriladi)" : "👁 Qayta yoqish", `sl:act:${m.telegramId}`);
  }
  return { text: lines.join("\n"), kb };
}

async function showSeller(ctx: MyContext, id: bigint, edit = false) {
  const m = await db.member.findUnique({ where: { telegramId: id } });
  if (!m || !canManage(ctx.actor, m.telegramId)) return;
  const { text, kb } = sellerCard(m, ctx.actor);
  if (edit) await ctx.editMessageText(text, { parse_mode: "HTML", reply_markup: kb }).catch(() => {});
  else await ctx.reply(text, { parse_mode: "HTML", reply_markup: kb });
}

async function showAdminPanel(ctx: MyContext, edit = false) {
  const on = await globalChannelOn();
  const sellers = await db.member.findMany({
    where: { role: "SELLER" },
    orderBy: { createdAt: "asc" },
    include: { _count: { select: { products: true } } },
    take: 40,
  });
  const kb = new InlineKeyboard()
    .text(on ? "⛔ Kanalga e'lonni hammasi uchun o'chirish" : "✅ Kanalga e'lonni hammasi uchun yoqish", "ad:ch")
    .row()
    .text("🔗 Yangi sotuvchi havolasi", "ad:inv");
  for (const m of sellers) {
    kb.row().text(`${m.active ? "👤" : "🙈"} ${m.name ?? m.username ?? m.telegramId} · ${m._count.products} ta`.slice(0, 60), `sl:open:${m.telegramId}`);
  }
  const text = [
    "⚙️ <b>Boshqaruv</b>",
    `📣 Umumiy kanalga e'lon: ${CHANNEL_ID ? (on ? "✅ yoqilgan" : "⛔ o'chirilgan") : "kanal sozlanmagan (TELEGRAM_CHANNEL_ID)"}`,
    "Kanalga telefon tushishi uchun umumiy tugma ham, sotuvchi tugmasi ham yoqilgan bo'lishi kerak.",
    sellers.length ? "\nSotuvchilar:" : "\nHozircha sotuvchi yo'q. «Yangi sotuvchi havolasi»ni bosing.",
  ].join("\n");
  if (edit) await ctx.editMessageText(text, { parse_mode: "HTML", reply_markup: kb }).catch(() => {});
  else await ctx.reply(text, { parse_mode: "HTML", reply_markup: kb });
}

async function inviteLink() {
  const token = randomBytes(12).toString("base64url");
  await db.invite.create({ data: { token } });
  return `https://t.me/${botUsername}?start=join_${token}`;
}

// ---------- Bot ----------

// Faqat shaxsiy chat. Har bir so'rov uchun rol aniqlanadi.
bot.use(async (ctx, next) => {
  if (ctx.chat?.type !== "private" || !ctx.from) return;
  const member = await findMember(ctx.from.id);
  ctx.actor = actorFor(ctx.from.id, member && (await syncUsername(member, ctx.from.username ?? "")));
  await next();
});

function helpFor(a: Actor) {
  if (a.kind === "buyer") {
    return "Salom! Bu telefonlar bozori. Telefonlarni ko'rish va sotuvchiga yozish uchun pastdagi tugmani bosing.";
  }
  const lines = [
    a.kind === "super"
      ? "Salom, superadmin! Sotuvchilar va kanalga e'lon sozlamalarini boshqarasiz."
      : `Salom${a.member.name ? `, ${a.member.name}` : ""}! Siz sotuvchisiz. Qo'shgan telefoningiz Mini App'ga joylanadi.`,
    "",
    "➕ <b>Yangi telefon</b> yoki /yangi: rasm, nom, narx va boshqalarni so'rayman",
    "📋 <b>Ro'yxat</b> yoki /royxat: narx va tavsifni o'zgartirish, sotildi deb belgilash yoki o'chirish",
    "👤 <b>Profil</b>: nom, Telegram username va kanalga e'lonni sozlash",
    "🔎 Telefon nomini yozsangiz, qidirib beraman",
    "/bekor: joriy ishni bekor qilish",
  ];
  if (a.kind === "super") lines.splice(5, 0, "⚙️ <b>Boshqaruv</b>: sotuvchi havolasi, sotuvchilar, umumiy kanal tugmasi");
  return lines.join("\n");
}

async function sendStart(ctx: MyContext) {
  const a = ctx.actor;
  if (a.kind === "buyer") {
    const kb = miniAppHttps ? new InlineKeyboard().webApp("🛍 Telefonlarni ochish", miniAppHttps) : undefined;
    return ctx.reply(helpFor(a), { reply_markup: kb });
  }
  return ctx.reply(helpFor(a), { parse_mode: "HTML", reply_markup: menuFor(a) });
}

async function joinSeller(ctx: MyContext, token: string) {
  const invite = await db.invite.findUnique({ where: { token } });
  if (!invite) return ctx.reply("Bu havola eskirgan yoki noto'g'ri. Superadmindan yangisini so'rang.");
  if (ctx.actor.kind === "super") return ctx.reply("Siz superadminsiz, sotuvchi bo'lishingiz shart emas.");
  const from = ctx.from!;
  if (!from.username) {
    return ctx.reply(
      "Xaridorlar sizga Telegram orqali yozadi, shuning uchun username kerak.\nTelegram → Sozlamalar → Username'ni o'rnating va havolani qayta bosing.",
    );
  }
  // Qo'lda yozilgan username/nom saqlanadi: faqat bo'sh bo'lsa to'ldiriladi
  const existing = await db.member.findUnique({ where: { telegramId: BigInt(from.id) } });
  await db.member.upsert({
    where: { telegramId: BigInt(from.id) },
    update: {
      role: "SELLER",
      active: true,
      username: existing?.username || from.username,
      telegramUsername: from.username,
      name: existing?.name || from.first_name,
    },
    create: {
      telegramId: BigInt(from.id),
      role: "SELLER",
      username: from.username,
      telegramUsername: from.username,
      name: from.first_name,
    },
  });
  // Havola bir martalik
  await db.invite.delete({ where: { token } }).catch(() => {});
  await refreshApp();
  ctx.actor = actorFor(from.id, await findMember(from.id));
  for (const id of SUPERADMIN_IDS) {
    bot.api.sendMessage(id, `✅ @${from.username} sotuvchi bo'ldi.`).catch(() => {});
  }
  await ctx.reply("✅ Siz sotuvchi bo'ldingiz! Telefon qo'shish uchun «➕ Yangi telefon» ni bosing.");
  return sendStart(ctx);
}

bot.command("start", async (ctx) => {
  const payload = ctx.match.trim();
  if (payload.startsWith("join_")) return joinSeller(ctx, payload.slice(5));
  return sendStart(ctx);
});
bot.command("help", sendStart);

bot.use(async (ctx, next) => {
  const text = ctx.message?.text;
  // Rasm ham yangi ish boshlanganini bildiradi: keyin yozilgan telefon nomi username deb olinmasin
  if (ctx.message?.photo || (text && (text.startsWith("/") || MENU_LABELS.has(text)))) prompts.delete(ctx.from!.id);
  await next();
});

// Xaridor uchun boshqa hech narsa yo'q: Mini App tugmasini ko'rsatamiz
bot.use(async (ctx, next) => {
  if (isStaff(ctx.actor)) return next();
  if (ctx.callbackQuery) return ctx.answerCallbackQuery({ text: "Ruxsat yo'q" });
  return sendStart(ctx);
});

async function startDraft(ctx: MyContext) {
  const a = ctx.actor;
  if (!isStaff(a)) return;
  const old = drafts.get(ctx.from!.id);
  if (old?.photoTimer) clearTimeout(old.photoTimer);
  prompts.delete(ctx.from!.id);
  const d = newDraft(a.kind === "seller" ? String(a.member.telegramId) : undefined);
  drafts.set(ctx.from!.id, d);
  await ask(ctx, d);
}

bot.command("yangi", startDraft);
bot.hears("➕ Yangi telefon", startDraft);
bot.command("royxat", (ctx) => showList(ctx, ctx.match.trim() || undefined));
bot.hears("📋 Ro'yxat", (ctx) => showList(ctx));
bot.command(["bekor", "cancel"], async (ctx) => {
  const d = drafts.get(ctx.from!.id);
  if (d?.photoTimer) clearTimeout(d.photoTimer);
  const had = !!d || !!getPrompt(ctx.from!.id);
  drafts.delete(ctx.from!.id);
  prompts.delete(ctx.from!.id);
  await ctx.reply(had ? "Bekor qilindi." : "Bekor qiladigan ish yo'q.", { reply_markup: menuFor(ctx.actor) });
});

bot.hears("👤 Profil", async (ctx) => {
  const a = ctx.actor;
  if (a.kind === "seller") return showSeller(ctx, a.member.telegramId);
  if (a.kind === "super") {
    const me = await ensureSelf(ctx);
    return showSeller(ctx, me.telegramId);
  }
});
bot.hears("⚙️ Boshqaruv", (ctx) => (ctx.actor.kind === "super" ? showAdminPanel(ctx) : undefined));

// ----- Sotuvchi tugmalari -----

bot.callbackQuery("ad:ch", async (ctx) => {
  if (ctx.actor.kind !== "super") return ctx.answerCallbackQuery({ text: "Ruxsat yo'q" });
  const on = await globalChannelOn();
  await setGlobalChannel(!on);
  await ctx.answerCallbackQuery({ text: !on ? "Kanalga e'lon yoqildi" : "Kanalga e'lon o'chirildi" });
  await showAdminPanel(ctx, true);
});

bot.callbackQuery("ad:inv", async (ctx) => {
  if (ctx.actor.kind !== "super") return ctx.answerCallbackQuery({ text: "Ruxsat yo'q" });
  await ctx.answerCallbackQuery();
  const link = await inviteLink();
  await ctx.reply(
    `🔗 Sotuvchi uchun havola (bir marta ishlaydi):\n${escapeHtml(link)}\n\nShuni sotuvchiga yuboring. U bosib botni ochsa, sotuvchi bo'ladi va telefon qo'sha oladi.`,
    { parse_mode: "HTML", link_preview_options: { is_disabled: true } },
  );
});

bot.callbackQuery(/^sl:(open|ch|un|nm|act):(-?[0-9]+)$/, async (ctx) => {
  const [, action, idStr] = ctx.match;
  const id = BigInt(idStr);
  const m = await db.member.findUnique({ where: { telegramId: id } });
  if (!m || !canManage(ctx.actor, m.telegramId)) return ctx.answerCallbackQuery({ text: "Ruxsat yo'q" });
  if (action === "act" && ctx.actor.kind !== "super") return ctx.answerCallbackQuery({ text: "Faqat superadmin" });
  switch (action) {
    case "open":
      await ctx.answerCallbackQuery();
      return showSeller(ctx, id);
    case "ch":
      await db.member.update({ where: { telegramId: id }, data: { postToChannel: !m.postToChannel } });
      await ctx.answerCallbackQuery({ text: m.postToChannel ? "Kanalga e'lon o'chirildi" : "Kanalga e'lon yoqildi" });
      return showSeller(ctx, id, true);
    case "un":
      await ctx.answerCallbackQuery();
      setPrompt(ctx.from.id, { kind: "sellerUsername", sellerId: idStr });
      return ctx.reply("✏️ Xaridorlar yozadigan Telegram username'ni yuboring (masalan <i>@mobil_olam</i>).\nBekor qilish: /bekor", {
        parse_mode: "HTML",
      });
    case "nm":
      await ctx.answerCallbackQuery();
      setPrompt(ctx.from.id, { kind: "sellerName", sellerId: idStr });
      return ctx.reply("✏️ Mini App va kanalda ko'rinadigan nomni yozing (masalan <i>Mobil Olam</i>).\nBekor qilish: /bekor", {
        parse_mode: "HTML",
      });
    case "act": {
      if (m.role === "SUPERADMIN") return ctx.answerCallbackQuery({ text: "Superadminni o'chirib bo'lmaydi" });
      await db.member.update({ where: { telegramId: id }, data: { active: !m.active } });
      if (m.active) {
        drafts.delete(Number(id));
        prompts.delete(Number(id));
        if (Number(id) > 0) bot.api.sendMessage(Number(id), "Siz sotuvchilar ro'yxatidan chiqarildingiz.").catch(() => {});
      }
      await refreshApp();
      await ctx.answerCallbackQuery({ text: m.active ? "Sotuvchi o'chirildi, telefonlari yashirildi" : "Sotuvchi qayta yoqildi" });
      return showSeller(ctx, id, true);
    }
  }
});

// "Username'ingiz boshqacha" xabaridagi tugma: Telegram'dagi hozirgi username'ga almashtiradi
bot.callbackQuery("un:own", async (ctx) => {
  const username = ctx.from.username;
  if (!username) return ctx.answerCallbackQuery({ text: "Telegram'da username o'rnatilmagan" });
  await setUsername(BigInt(ctx.from.id), username);
  await ctx.answerCallbackQuery();
  await ctx.editMessageText(`✅ Endi xaridorlar @${username} ga yozadi.`).catch(() => {});
});

// Fayl ko'rinishidagi rasmni kanalga rasm qilib qayta yuborib bo'lmaydi: oddiy rasm qilib yuborishni so'raymiz
bot.on("message:document", (ctx) =>
  ctx.reply("Rasmni fayl emas, oddiy rasm (📷 Photo) qilib yuboring: yuborishda «Siqish / Compress» belgisini qoldiring."),
);

// Rasmlar. Bo'sh turganda rasm yuborilsa, yangi telefon boshlanadi (sotuvchi uchun).
bot.on("message:photo", async (ctx) => {
  const uid = ctx.from.id;
  const fileId = ctx.message.photo.at(-1)?.file_id;
  if (!fileId) return;

  let d = drafts.get(uid);
  if (!d) {
    if (ctx.actor.kind === "super") return ctx.reply("Avval «➕ Yangi telefon» ni bosib, sotuvchini tanlang.");
    d = newDraft(ctx.actor.kind === "seller" ? String(ctx.actor.member.telegramId) : undefined);
    drafts.set(uid, d);
  }
  if (d.step !== "photos") {
    return ctx.reply("Hozir rasm emas, boshqa ma'lumot kutilyapti. Qaytadan boshlash: /bekor, so'ng rasm yuboring.");
  }
  if (d.photos.length >= MAX_PHOTOS) return;
  d.photos.push(fileId);

  // Albomdagi har bir rasmga alohida javob bermaslik uchun biroz kutamiz
  if (d.photoTimer) clearTimeout(d.photoTimer);
  const draft = d;
  d.photoTimer = setTimeout(() => {
    draft.photoTimer = undefined;
    if (drafts.get(uid) !== draft || draft.step !== "photos") return;
    const kb = new InlineKeyboard().text(`✅ Tayyor (${draft.photos.length} ta rasm)`, "w:photos-done");
    const more = draft.photos.length >= MAX_PHOTOS ? "Rasmlar soni chegarasiga yetdi." : "Yana rasm yuborishingiz mumkin.";
    ctx.reply(`📸 ${draft.photos.length} ta rasm qabul qilindi. ${more}`, { reply_markup: kb }).catch(console.error);
  }, 1200);
});

bot.callbackQuery("w:photos-done", async (ctx) => {
  await ctx.answerCallbackQuery();
  const d = drafts.get(ctx.from.id);
  if (!d || d.step !== "photos" || !d.photos.length) return;
  await ctx.editMessageReplyMarkup().catch(() => {});
  advance(d);
  await ask(ctx, d);
});

// Superadmin: sotuvchi tanlash
bot.callbackQuery(/^w:seller:(-?[0-9]+)$/, async (ctx) => {
  await ctx.answerCallbackQuery();
  const d = drafts.get(ctx.from.id);
  if (!d || d.step !== "seller" || ctx.actor.kind !== "super") return;
  const m = await db.member.findUnique({ where: { telegramId: BigInt(ctx.match[1]) } });
  if (!m || !m.active) return ctx.reply("Sotuvchi topilmadi.");
  d.sellerId = String(m.telegramId);
  await ctx.editMessageText(`👤 Sotuvchi: ${m.name ?? m.username ?? m.telegramId}`).catch(() => {});
  advance(d);
  await ask(ctx, d);
});

// Tugma orqali javoblar
bot.callbackQuery(/^w:(skip|brand:.+|storage:.+|cond:(NEW|USED))$/, async (ctx) => {
  await ctx.answerCallbackQuery();
  const d = drafts.get(ctx.from.id);
  if (!d) return ctx.reply("Bu tugma eskirgan. Yangi telefon: /yangi");
  const data = ctx.match[1];
  const [kind, ...rest] = data.split(":");
  const value = rest.join(":");
  if (kind === "skip" && ["storage", "color", "description"].includes(d.step)) {
    if (d.step === "storage") d.storage = null;
    if (d.step === "color") d.color = null;
    if (d.step === "description") d.description = null;
  } else if (kind === "brand" && d.step === "brand") d.brand = value;
  else if (kind === "storage" && d.step === "storage") d.storage = value;
  else if (kind === "cond" && d.step === "condition") d.condition = value as "NEW" | "USED";
  else return;
  await ctx.editMessageReplyMarkup().catch(() => {});
  advance(d);
  await ask(ctx, d);
});

bot.callbackQuery("w:edit", async (ctx) => {
  await ctx.answerCallbackQuery();
  const d = drafts.get(ctx.from.id);
  if (!d || d.step !== "confirm") return;
  const kb = new InlineKeyboard()
    .text("Nomi", "w:f:name")
    .text("Brendi", "w:f:brand")
    .text("Narxi", "w:f:price")
    .row()
    .text("Xotirasi", "w:f:storage")
    .text("Rangi", "w:f:color")
    .text("Holati", "w:f:condition")
    .row()
    .text("Tavsif", "w:f:description")
    .text("Rasmlar", "w:f:photos");
  await ctx.editMessageText("Nimani o'zgartiramiz?", { reply_markup: kb });
});

bot.callbackQuery(/^w:f:(name|brand|price|storage|color|condition|description|photos)$/, async (ctx) => {
  await ctx.answerCallbackQuery();
  const d = drafts.get(ctx.from.id);
  if (!d || d.step !== "confirm") return;
  await ctx.editMessageReplyMarkup().catch(() => {});
  d.step = ctx.match[1] as Step;
  d.editing = true;
  if (d.step === "photos") d.photos = [];
  await ask(ctx, d);
});

bot.callbackQuery("w:cancel", async (ctx) => {
  await ctx.answerCallbackQuery();
  drafts.delete(ctx.from.id);
  await ctx.editMessageText("Bekor qilindi.").catch(() => {});
  await ctx.reply("Bosh menyu", { reply_markup: menuFor(ctx.actor) });
});

bot.callbackQuery("w:pub", async (ctx) => {
  const d = drafts.get(ctx.from.id);
  if (!d || d.step !== "confirm" || d.publishing) return ctx.answerCallbackQuery();
  // Sotuvchi faqat o'z nomidan joylay oladi
  if (!d.sellerId || !canManage(ctx.actor, BigInt(d.sellerId))) return ctx.answerCallbackQuery({ text: "Ruxsat yo'q" });
  d.publishing = true;
  await ctx.answerCallbackQuery({ text: "Joylanmoqda…" });
  await ctx.editMessageReplyMarkup().catch(() => {});
  try {
    await publish(ctx, d);
    drafts.delete(ctx.from.id);
  } catch (e) {
    d.publishing = false;
    console.error("E'lon qilishda xato:", e);
    const kb = new InlineKeyboard().text("🔁 Qayta urinish", "w:pub").text("❌ Bekor qilish", "w:cancel");
    await ctx.reply(`⚠️ Xato: ${e instanceof Error ? e.message : String(e)}`, { reply_markup: kb });
  }
});

// Matnli javoblar
bot.on("message:text", async (ctx) => {
  const text = ctx.message.text.trim();
  const uid = ctx.from.id;

  const prompt = getPrompt(uid);
  if (prompt && "productId" in prompt) {
    const p = await loadProduct(ctx, prompt.productId);
    if (!p) {
      prompts.delete(uid);
      return ctx.reply("Bu telefon topilmadi yoki sizga tegishli emas.");
    }
    if (prompt.kind === "productPrice") {
      const price = parsePrice(text);
      if (!price) return ctx.reply("Narxni tushunmadim. Masalan: 12 500 000 yoki 12,5 mln");
      prompts.delete(uid);
      return updateProduct(ctx, p.id, { price });
    }
    if (text.length > 3000) return ctx.reply("Tavsif 3000 belgidan oshmasin.");
    prompts.delete(uid);
    return updateProduct(ctx, p.id, { description: text });
  }
  if (prompt) {
    const m = await db.member.findUnique({ where: { telegramId: BigInt(prompt.sellerId) } });
    if (!m || !canManage(ctx.actor, m.telegramId)) {
      prompts.delete(uid);
      return ctx.reply("Ruxsat yo'q.");
    }
    if (prompt.kind === "sellerName") {
      if (text.length < 2 || text.length > 60) return ctx.reply("Nom 2–60 belgi bo'lsin.");
      await db.member.update({ where: { telegramId: m.telegramId }, data: { name: text } });
      prompts.delete(uid);
      await refreshApp();
      await ctx.reply(`✅ Nom o'zgardi: ${text}`);
      return showSeller(ctx, m.telegramId);
    }
    const username = parseUsername(text);
    if (!username) return ctx.reply("Username noto'g'ri. Masalan: @mobil_olam (5–32 belgi, lotin harflari, raqam va _).");
    await setUsername(m.telegramId, username);
    prompts.delete(uid);
    await ctx.reply(`✅ Endi xaridorlar @${username} ga yozadi.`);
    return showSeller(ctx, m.telegramId);
  }

  const d = drafts.get(uid);
  if (!d) {
    if (text.startsWith("/")) return sendStart(ctx);
    return showList(ctx, text.slice(0, 60));
  }
  switch (d.step) {
    case "seller":
      return ctx.reply("Yuqoridagi tugmalardan sotuvchini tanlang.");
    case "photos":
      return ctx.reply(d.photos.length ? "Rasmlar tayyor bo'lsa, «Tayyor» tugmasini bosing." : "Avval rasm yuboring.");
    case "name":
      if (text.length < 2 || text.length > 120) return ctx.reply("Nom 2–120 belgi bo'lsin.");
      d.name = text;
      break;
    case "brand":
      if (text.length > 40) return ctx.reply("Brend nomi juda uzun.");
      d.brand = text;
      break;
    case "price": {
      const price = parsePrice(text);
      if (!price) return ctx.reply("Narxni tushunmadim. Masalan: 12 500 000 yoki 12,5 mln");
      d.price = price;
      break;
    }
    case "storage":
      if (text.length > 40) return ctx.reply("Juda uzun. Masalan: 256 GB");
      d.storage = text;
      break;
    case "color":
      if (text.length > 40) return ctx.reply("Juda uzun. Masalan: Qora");
      d.color = text;
      break;
    case "condition":
      return ctx.reply("Tugmalardan birini bosing: Yangi yoki Ishlatilgan.");
    case "description":
      if (text.length > 3000) return ctx.reply("Tavsif 3000 belgidan oshmasin.");
      d.description = text;
      break;
    case "confirm":
      return ctx.reply("Yuqoridagi tugmalardan birini bosing: E'lon qilish, Tahrirlash yoki Bekor qilish.");
  }
  advance(d);
  await ask(ctx, d);
});

// ----- Ro'yxatdagi telefon: tahrirlash / sotildi / o'chirish (faqat o'zining telefoni) -----

bot.callbackQuery(/^p:(.+)$/, async (ctx) => {
  await ctx.answerCallbackQuery();
  const p = await loadProduct(ctx, ctx.match[1]);
  if (!p) return ctx.reply("Bu telefon topilmadi yoki sizga tegishli emas.");
  const { text, kb } = productCard(p);
  await ctx.reply(text, { parse_mode: "HTML", reply_markup: kb, link_preview_options: { is_disabled: true } });
});

bot.callbackQuery(/^ed:(price|desc|clear):(.+)$/, async (ctx) => {
  const p = await loadProduct(ctx, ctx.match[2]);
  if (!p) return ctx.answerCallbackQuery({ text: "Topilmadi yoki ruxsat yo'q" });
  await ctx.answerCallbackQuery();
  if (ctx.match[1] === "price") {
    setPrompt(ctx.from.id, { kind: "productPrice", productId: p.id });
    return ctx.reply(
      `💰 <b>${escapeHtml(p.name)}</b>, hozirgi narxi: ${formatPrice(p.price)} so'm.\nYangi narxni yozing (masalan <i>12,5 mln</i>).\nBekor qilish: /bekor`,
      { parse_mode: "HTML" },
    );
  }
  if (ctx.match[1] === "clear") {
    prompts.delete(ctx.from.id);
    await ctx.editMessageReplyMarkup().catch(() => {});
    return updateProduct(ctx, p.id, { description: "" });
  }
  setPrompt(ctx.from.id, { kind: "productDescription", productId: p.id });
  const kb = p.description ? new InlineKeyboard().text("🧹 Tavsifni olib tashlash", `ed:clear:${p.id}`) : undefined;
  if (p.description) await ctx.reply(`📝 Hozirgi tavsif:\n\n${p.description}`);
  return ctx.reply("Yangi tavsifni to'liq yozing.\nBekor qilish: /bekor", { reply_markup: kb });
});

bot.callbackQuery(/^(sold|back):(.+)$/, async (ctx) => {
  const sold = ctx.match[1] === "sold";
  const existing = await loadProduct(ctx, ctx.match[2]);
  if (!existing) return ctx.answerCallbackQuery({ text: "Topilmadi yoki ruxsat yo'q" });
  const p = await db.product.update({
    where: { id: existing.id },
    data: { stock: sold ? 0 : Math.max(1, existing.stock) },
    include: { seller: true },
  });
  await ctx.answerCallbackQuery({ text: sold ? "Sotildi deb belgilandi" : "Yana sotuvda" });
  await refreshApp();
  const channel = await updateChannelPost(p, sold);
  const note =
    channel === "ok"
      ? sold
        ? "✅ Mini App'da «Sotilgan», kanalda «SOTILDI» deb belgilandi."
        : "✅ Mini App'da va kanalda yana sotuvda."
      : channel === "failed"
        ? "✅ Mini App'da yangilandi. ⚠️ Kanal e'lonini tahrirlab bo'lmadi."
        : "✅ Mini App'da yangilandi.";
  await editCard(ctx, p, note);
});

bot.callbackQuery(/^del:(.+)$/, async (ctx) => {
  await ctx.answerCallbackQuery();
  const p = await loadProduct(ctx, ctx.match[1]);
  if (!p) return ctx.reply("Topilmadi yoki ruxsat yo'q.");
  const kb = new InlineKeyboard().text("🗑 Ha, o'chirish", `delok:${p.id}`).text("Yo'q", `p:${p.id}`);
  await ctx.reply(
    `<b>${escapeHtml(p.name)}</b> Mini App'dan o'chirilsinmi? Kanaldagi e'loni ham o'chiriladi. Buni qaytarib bo'lmaydi.`,
    { parse_mode: "HTML", reply_markup: kb },
  );
});

bot.callbackQuery(/^delok:(.+)$/, async (ctx) => {
  const p = await loadProduct(ctx, ctx.match[1]);
  if (!p) return ctx.answerCallbackQuery({ text: "Allaqachon o'chirilgan yoki ruxsat yo'q" });
  await db.product.delete({ where: { id: p.id } });
  const imageIds = p.images.map(imageIdFromUrl).filter((id): id is string => !!id);
  if (imageIds.length) await db.image.deleteMany({ where: { id: { in: imageIds } } });
  await refreshApp();
  let note = "";
  if (p.telegramMessageIds.length && CHANNEL_ID) {
    try {
      await bot.api.deleteMessages(CHANNEL_ID, p.telegramMessageIds);
      note = " Kanaldagi e'lon ham o'chirildi.";
    } catch (e) {
      note = ` ⚠️ Kanaldagi e'lonni o'chirib bo'lmadi (${e instanceof GrammyError ? e.description : "xato"}). Uni qo'lda o'chiring.`;
    }
  }
  await ctx.answerCallbackQuery({ text: "O'chirildi" });
  await ctx.editMessageText(`🗑 ${escapeHtml(p.name)} o'chirildi.${note}`, { parse_mode: "HTML" }).catch(() => {});
});

bot.on("callback_query:data", (ctx) => ctx.answerCallbackQuery({ text: "Bu tugma eskirgan" }));

bot.catch((err) => {
  console.error("Bot xatosi:", err.error);
  err.ctx.reply("⚠️ Kutilmagan xato yuz berdi. Qaytadan urinib ko'ring.").catch(() => {});
});

// ---------- Ishga tushirish ----------

async function main() {
  await db.$connect();
  await bot.init();
  botUsername = bot.botInfo.username ?? "";
  await bot.api.setMyCommands(
    [
      { command: "start", description: "Boshlash" },
      { command: "yangi", description: "Yangi telefon qo'shish (sotuvchi)" },
      { command: "royxat", description: "Telefonlar ro'yxati (tahrirlash / sotildi / o'chirish)" },
      { command: "bekor", description: "Joriy ishni bekor qilish" },
    ],
    { scope: { type: "all_private_chats" } },
  );
  // Chatdagi pastki chap "menyu" tugmasi hamma uchun Mini App'ni ochadi
  if (miniAppHttps) {
    await bot.api
      .setChatMenuButton({ menu_button: { type: "web_app", text: "Telefonlar", web_app: { url: miniAppHttps } } })
      .catch((e) => console.warn("Menyu tugmasini o'rnatib bo'lmadi:", e instanceof Error ? e.message : e));
  } else {
    console.warn("Ogohlantirish: MINIAPP_URL https:// bilan boshlanmaydi, Mini App tugmalari ko'rinmaydi.");
  }
  if (!CHANNEL_ID) console.warn("Ogohlantirish: TELEGRAM_CHANNEL_ID yo'q, kanalga e'lon qilinmaydi.");
  if (!REVALIDATE_SECRET) console.warn("Ogohlantirish: REVALIDATE_SECRET yo'q, yangi telefon Mini App'da 1 soatgacha kechikishi mumkin.");

  const stop = async () => {
    await bot.stop();
    await db.$disconnect();
    process.exit(0);
  };
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);

  // Tekshiruv tugagach keyingisini rejalashtiramiz: ikkitasi ustma-ust tushmaydi
  const usernameLoop = async () => {
    await checkUsernames().catch((e) => console.error("Username'larni tekshirishda xato:", e));
    setTimeout(usernameLoop, USERNAME_CHECK_MS);
  };
  void usernameLoop();

  await bot.start({
    drop_pending_updates: false,
    allowed_updates: ["message", "callback_query"],
    onStart: (me) => console.log(`Bot ishga tushdi: @${me.username}. Superadminlar: ${[...SUPERADMIN_IDS].join(", ")}`),
  });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
