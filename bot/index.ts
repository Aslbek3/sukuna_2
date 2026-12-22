// Telegram bot: superadmin telefon qo'shadi -> Mini App'ga joylanadi va (yoqilgan bo'lsa) umumiy kanalga e'lon tushadi.
// Xaridorlar botda faqat Mini App tugmasini ko'radi.
// Ishga tushirish: npm run bot  (long polling, alohida jarayon)
import "dotenv/config";
import { randomUUID } from "node:crypto";
import { Bot, InlineKeyboard, Keyboard, GrammyError, type Context } from "grammy";
import { run, sequentialize, type RunnerHandle } from "@grammyjs/runner";
import type { InputMediaPhoto, Message } from "grammy/types";
import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient, type Product, type Member } from "../src/generated/prisma/client";
import { slugify } from "../src/lib/slug";
import { formatPrice, conditionLabels } from "../src/lib/format";
import { buildCaption, channelButtons, escapeHtml, miniAppLink, type AdFields } from "../src/lib/channel-post";
import { getContactUsername, CONTACT_KEY } from "../src/lib/contact";
import { getInstallmentTerms } from "../src/lib/installments";
import { recordSale } from "../src/lib/sales";
import { DraftStore, ORDER, type Draft, type Restored, type Step } from "./drafts";
import { guessBrand, imageIdFromUrl, parsePrice, parseUsername } from "./text";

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
const CHANNEL_SETTING_KEY = "channelPosting"; // "off" bo'lsa, kanalga e'lon o'chiq

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

// ---------- Rollar ----------

type Actor = { kind: "super"; id: number } | { kind: "buyer"; id: number };
type MyContext = Context & { actor: Actor };
type Staff = Extract<Actor, { kind: "super" }>;

const bot = new Bot<MyContext>(TOKEN, { client: { apiRoot: API_ROOT } });

// Superadmin huquqi faqat TELEGRAM_ADMIN_IDS dan keladi. Boshqa hamma xaridor.
function actorFor(id: number): Actor {
  return SUPERADMIN_IDS.has(id) ? { kind: "super", id } : { kind: "buyer", id };
}

const isStaff = (a: Actor): a is Staff => a.kind === "super";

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

// Kanalga e'lonni yoqadi/o'chiradi, yangi holatni qaytaradi (pastki panel tugmasi va Boshqaruv ichidagi tugma ikkalasi ham shuni ishlatadi)
async function toggleChannel() {
  const on = await globalChannelOn();
  await setGlobalChannel(!on);
  return !on;
}

// Aloqa username'i (xaridor shunga yozadi): sozlama, bo'lmasa telefon egasining username'i
async function contactFor(seller: { username: string | null }) {
  return (await getContactUsername(db)) ?? seller.username;
}

async function setContact(username: string) {
  await db.setting.upsert({
    where: { key: CONTACT_KEY },
    update: { value: username },
    create: { key: CONTACT_KEY, value: username },
  });
}

// Kanal berilgan va umumiy tugma yoqilgan bo'lsa, telefon kanalga ham chiqadi
async function channelAllowed() {
  return !!CHANNEL_ID && (await globalChannelOn());
}

// ---------- Yangi telefon qo'shish suhbati ----------

const drafts = new DraftStore(db);

// Matn kutilayotgan boshqa so'rovlar (aloqa username, joylangan telefon narxi va tavsifi)
type PromptBody =
  | { kind: "contactUsername" }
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
const MENU = {
  add: "➕ Yangi telefon",
  list: "📋 Ro'yxat",
  admin: "⚙️ Boshqaruv",
  channel: "📣 Kanalga e'lon",
  contact: "✉️ Aloqa",
  app: "🛍 Mini App",
  help: "ℹ️ Yordam",
};
const MENU_LABELS = new Set(Object.values(MENU));
const CANCEL = "❌ Bekor qilish";

const SKIP = "w:skip";

// Xabar yozish maydoni ostidagi doimiy panel: faqat xodim uchun (xaridorda Mini App tugmasi endi matn ostida, inline)
function menuFor(a: Actor) {
  if (!isStaff(a)) return undefined;
  const kb = new Keyboard();
  kb.text(MENU.add).text(MENU.list).row().text(MENU.admin).text(MENU.help).row().text(MENU.channel).text(MENU.contact);
  // Panel tugmasidan to'g'ridan-to'g'ri ochilsa, Telegram kimligini bermaydi va Admin bo'limi chiqmaydi.
  // Shuning uchun bu oddiy tugma: bot javobida Mini App'ni ochadigan tugma yuboradi.
  if (miniAppHttps) kb.row().text(MENU.app);
  return kb.resized().persistent();
}

// E'lon to'ldirilayotganda asosiy panel o'rnida turadi: adashib boshqa tugma bosilib, e'lon yo'qolmasin
const cancelPanel = () => new Keyboard().text(CANCEL).resized().persistent();

function newDraft(): Draft {
  return { step: "photos", editing: false, photos: [], productId: randomUUID() };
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

async function existingBrands() {
  const rows = await db.product.groupBy({
    by: ["brand"],
    orderBy: { _count: { brand: "desc" } },
    take: 8,
  });
  return rows.map((r) => r.brand);
}

async function ask(ctx: MyContext, d: Draft) {
  const kb = new InlineKeyboard();
  switch (d.step) {
    case "photos":
      return ctx.reply(
        `📸 Telefon rasmlarini yuboring (1–${MAX_PHOTOS} ta, albom qilib yuborsa ham bo'ladi).`,
        { reply_markup: cancelPanel() },
      );
    case "name":
      return ctx.reply("✍️ Telefon nomini yozing.\nMasalan: <i>iPhone 15 Pro Max</i>", { parse_mode: "HTML" });
    case "brand": {
      const guess = d.name ? guessBrand(d.name) : null;
      const options = [...new Set([guess, ...(await existingBrands())].filter((b): b is string => !!b))].slice(0, 8);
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
    case "installment":
      // Shartlar kiritilmagan bo'lsa so'ramaymiz: hisoblagich baribir ko'rinmaydi
      if (!(await getInstallmentTerms(db)).length) {
        if (d.editing) await ctx.reply("Avval Mini App → Admin → Sozlamalar bo'limida bo'lib to'lash muddati va foizini kiriting.");
        advance(d);
        return ask(ctx, d);
      }
      kb.text("✅ Ha", "w:inst:yes").text("Yo'q", "w:inst:no");
      return ctx.reply("💳 Bu telefon bo'lib to'lashga ham beriladimi?", { reply_markup: kb });
    case "confirm":
      return showPreview(ctx, d);
  }
}

async function showPreview(ctx: MyContext, d: Draft) {
  const self = await ensureSelf(ctx);
  const caption = buildCaption(draftFields(d), {
    sellerUsername: await contactFor(self),
    appUrl: appLink(),
  });
  const kb = new InlineKeyboard()
    .text("✅ E'lon qilish", "w:pub")
    .row()
    .text("✏️ Tahrirlash", "w:edit")
    .text("❌ Bekor qilish", "w:cancel");
  const toChannel = (await channelAllowed()) ? "Kanalga ham tushadi." : "Kanalga tushmaydi (o'chirilgan).";
  await ctx.replyWithPhoto(d.photos[0], { caption, parse_mode: "HTML" });
  return ctx.reply(`Mini App'ga shunday joylanadi (${d.photos.length} ta rasm bilan). ${toChannel}${d.installment ? " 💳 Bo'lib to'lash bor." : ""} Tasdiqlaysizmi?`, {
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

// Ikki superadmin bir vaqtda bir xil telefon qo'shsa, slug band bo'lib qolishi mumkin: keyingisini olamiz
async function createProduct(d: Draft, data: Omit<Prisma.ProductUncheckedCreateInput, "slug">) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await db.product.create({ data: { ...data, slug: await uniqueSlug(d) }, include: { seller: true } });
    } catch (e) {
      const taken = e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";
      if (!taken || attempt >= 5) throw e;
    }
  }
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

const channelKeyboard = (p: ProductWithSeller, sold: boolean, contact: string | null) =>
  channelButtons(productLink(p.slug), contact, sold);

function captionFor(p: ProductWithSeller, contact: string | null, sold = false) {
  return buildCaption(p, {
    sellerUsername: contact,
    appUrl: productLink(p.slug),
    sold,
  });
}

// Kanalga e'lon: 1 ta rasm bo'lsa tugmalar bilan, bir nechta bo'lsa albom (albomga tugma qo'yib bo'lmaydi)
async function postToChannel(p: ProductWithSeller, photoIds: string[]) {
  const contact = await contactFor(p.seller);
  const caption = captionFor(p, contact);
  if (photoIds.length === 1) {
    return [
      await bot.api.sendPhoto(CHANNEL_ID, photoIds[0], {
        caption,
        parse_mode: "HTML",
        reply_markup: channelKeyboard(p, false, contact),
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
    const contact = await contactFor(p.seller);
    await bot.api.editMessageCaption(CHANNEL_ID, first, {
      caption: captionFor(p, contact, sold),
      parse_mode: "HTML",
      reply_markup: p.telegramMessageIds.length === 1 ? channelKeyboard(p, sold, contact) : undefined,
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

const CHANNEL_EDIT_GAP_MS = 3000; // Telegram kanalda daqiqasiga taxminan 20 ta amalga ruxsat beradi
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Aloqa username'i o'zgarganda sotuvdagi telefonlarning kanal e'lonlarini ham yangilaydi (fonda, sekin)
async function refreshChannelPosts() {
  if (!CHANNEL_ID) return;
  const rows = await db.product.findMany({
    where: { stock: { gt: 0 }, telegramMessageIds: { isEmpty: false } },
    select: { id: true },
  });
  for (const [i, { id }] of rows.entries()) {
    if (i) await sleep(CHANNEL_EDIT_GAP_MS);
    // Kutish paytida sotilgan yoki o'zgargan bo'lishi mumkin: har safar yangisini o'qiymiz
    const p = await db.product.findUnique({ where: { id }, include: { seller: true } });
    if (p) await updateChannelPost(p, p.stock === 0);
  }
}

function channelLink(m: Message) {
  return m.chat.type === "channel" && m.chat.username ? `https://t.me/${m.chat.username}/${m.message_id}` : null;
}

async function publish(ctx: MyContext, d: Draft) {
  const seller = await ensureSelf(ctx);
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
      product = await createProduct(d, {
        id: d.productId,
        sellerId: seller.telegramId,
        name: d.name!,
        brand: d.brand!,
        price: d.price!,
        storage: d.storage ?? null,
        color: d.color ?? null,
        condition: d.condition ?? "NEW",
        description: d.description ?? "",
        installment: d.installment ?? false,
        stock: 1,
        images: imageIds.map((id) => `/api/images/${id}`),
      });
    } catch (e) {
      // Yarim yuklangan rasmlar bazada qolib ketmasin
      if (imageIds.length) await db.image.deleteMany({ where: { id: { in: imageIds } } }).catch(() => {});
      throw e;
    }
  }
  const refreshed = await refreshApp();

  // 2) Kanalga e'lon (faqat yoqilgan bo'lsa)
  let channelNote: string;
  if (product.telegramMessageIds.length) {
    channelNote = "📣 Kanalga allaqachon joylangan.";
  } else if (await channelAllowed()) {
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
    `✅ <b>${escapeHtml(product.name)}</b> Mini App'ga qo'shildi.`,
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
      const label = `${mark} ${p.name} ${p.storage ?? ""} · ${shortPrice(p.price)}`.replace(/\s+/g, " ");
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
    state,
    p.installment ? "💳 Bo'lib to'lash bor" : "💳 Bo'lib to'lash yo'q",
    p.telegramMessageIds.length ? "📣 Kanalda e'lon bor" : "📣 Kanalda e'lon yo'q",
  ];
  const link = productLink(p.slug);
  if (link) lines.push(`📲 ${escapeHtml(link)}`);
  const kb = new InlineKeyboard();
  if (p.stock > 0) kb.text("❌ Sotildi", `sold:${p.id}`);
  else kb.text("🔄 Yana sotuvda", `back:${p.id}`);
  kb.text("🗑 O'chirish", `del:${p.id}`);
  kb.row().text("💰 Narxini o'zgartirish", `ed:price:${p.id}`).text("📝 Tavsifini o'zgartirish", `ed:desc:${p.id}`);
  kb.row().text(p.installment ? "💳 Bo'lib to'lashni o'chirish" : "💳 Bo'lib to'lashni yoqish", `inst:${p.installment ? "off" : "on"}:${p.id}`);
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

// Mahsulotni olib, huquqni tekshiradi. Huquq bo'lmasa null.
async function loadProduct(ctx: MyContext, id: string) {
  const p = await db.product.findUnique({ where: { id }, include: { seller: true } });
  if (!p || !isStaff(ctx.actor)) return null;
  return p;
}

// ---------- Boshqaruv ----------

async function showAdminPanel(ctx: MyContext, edit = false) {
  const on = await globalChannelOn();
  const contact = await getContactUsername(db);
  const kb = new InlineKeyboard()
    .text(on ? "⛔ Kanalga e'lonni o'chirish" : "✅ Kanalga e'lonni yoqish", "ad:ch")
    .row()
    .text("✏️ Aloqa username'ini o'zgartirish", "ad:un");
  const text = [
    "⚙️ <b>Boshqaruv</b>",
    `📣 Kanalga e'lon: ${CHANNEL_ID ? (on ? "✅ yoqilgan" : "⛔ o'chirilgan") : "kanal sozlanmagan (TELEGRAM_CHANNEL_ID)"}`,
    contact
      ? `✉️ Aloqa: xaridorlar @${escapeHtml(contact)} ga yozadi`
      : "⚠️ Aloqa username'i kiritilmagan: «Sotuvchiga yozish» tugmasi chiqmaydi. «Aloqa username'ini o'zgartirish» ni bosing.",
  ].join("\n");
  if (edit) await ctx.editMessageText(text, { parse_mode: "HTML", reply_markup: kb }).catch(() => {});
  else await ctx.reply(text, { parse_mode: "HTML", reply_markup: kb });
}

// Boshqaruv ichidagi tugma va pastki panel tugmasi (✉️ Aloqa) ikkalasi ham shuni ishlatadi
async function promptContactUsername(ctx: MyContext) {
  setPrompt(ctx.from!.id, { kind: "contactUsername" });
  await ctx.reply("✏️ Xaridorlar yozadigan Telegram username'ni yuboring (masalan <i>@mobil_olam</i>).", {
    parse_mode: "HTML",
    reply_markup: new InlineKeyboard().text(CANCEL, "pr:cancel"),
  });
}

// ---------- Bot ----------

// Turli odamlarning xabarlari parallel bajariladi (biri rasm yuklayotganda boshqalar kutmaydi),
// bitta odamniki esa yuborilgan tartibda, birin-ketin. Bitta telefon ustidagi ishlar (joylash, sotildi, narx)
// ikki admindan kelsa ham birin-ketin boradi: aks holda kanal e'lonida eski holat qolib ketishi mumkin.
const PRODUCT_BUTTON = /^(?:sold|back|del|delok|inst:on|inst:off|ed:clear):(.+)$/;

function orderKeys(ctx: Context) {
  if (!ctx.from) return [];
  const uid = ctx.from.id;
  const prompt = prompts.get(uid);
  const productIds = [
    PRODUCT_BUTTON.exec(ctx.callbackQuery?.data ?? "")?.[1],
    prompt && "productId" in prompt ? prompt.productId : undefined,
    drafts.get(uid)?.productId,
  ];
  return [`u:${uid}`, ...new Set(productIds.filter((id) => !!id).map((id) => `p:${id}`))];
}

bot.use(sequentialize(orderKeys));

// Faqat shaxsiy chat. Har bir so'rov uchun rol aniqlanadi.
bot.use(async (ctx, next) => {
  if (ctx.chat?.type !== "private" || !ctx.from) return;
  ctx.actor = actorFor(ctx.from.id);
  await next();
});

function helpFor(a: Actor) {
  if (a.kind === "buyer") {
    return "Salom! Bu telefonlar bozori. Telefonlarni ko'rish va sotuvchiga yozish uchun pastdagi tugmani bosing.";
  }
  return [
    "Salom! Telefonlarni shu yerdan boshqarasiz.",
    "",
    "➕ <b>Yangi telefon</b> yoki /yangi: rasm, nom, narx va boshqalarni so'rayman",
    "📋 <b>Ro'yxat</b> yoki /royxat: narx va tavsifni o'zgartirish, sotildi deb belgilash yoki o'chirish",
    "⚙️ <b>Boshqaruv</b>: joriy holatni ko'rish",
    "📣 <b>Kanalga e'lon</b>: yoqish/o'chirish",
    "✉️ <b>Aloqa</b>: xaridorlar yozadigan username'ni o'zgartirish",
    "🔎 Telefon nomini yozsangiz, qidirib beraman",
    "🛍 <b>Mini App</b>: xaridorlar ko'radigan ro'yxat va Admin bo'limi",
    "❌ <b>Bekor qilish</b> yoki /bekor: joriy ishni bekor qilish",
  ].join("\n");
}

async function sendStart(ctx: MyContext) {
  const a = ctx.actor;
  if (a.kind === "buyer") {
    // Pastki panelda emas, xabar matni ostida (inline) tugma: Mini App shu yerdan ham to'g'ridan-to'g'ri ochiladi
    const kb = miniAppHttps ? new InlineKeyboard().webApp("🛍 Telefonlarni ko'rish", miniAppHttps) : undefined;
    return ctx.reply(helpFor(a), { reply_markup: kb });
  }
  return ctx.reply(helpFor(a), { parse_mode: "HTML", reply_markup: menuFor(a) });
}

bot.command("start", async (ctx) => {
  return sendStart(ctx);
});
bot.command("help", sendStart);

bot.use(async (ctx, next) => {
  const text = ctx.message?.text;
  // Rasm ham yangi ish boshlanganini bildiradi: keyin yozilgan telefon nomi username deb olinmasin
  // Bekor qilish so'rovni o'zi o'chiradi (nima bekor bo'lganini bilishi kerak)
  const cancel = !!text && /^\/(bekor|cancel)\b/.test(text);
  if (ctx.message?.photo || (text && !cancel && (text.startsWith("/") || MENU_LABELS.has(text)))) prompts.delete(ctx.from!.id);
  await next();
});

// Xaridor uchun boshqa hech narsa yo'q: Mini App tugmasini ko'rsatamiz
bot.use(async (ctx, next) => {
  if (isStaff(ctx.actor)) return next();
  if (ctx.callbackQuery) return ctx.answerCallbackQuery({ text: "Ruxsat yo'q" });
  return sendStart(ctx);
});

// Har bir amaldan keyin chala e'lon bazaga yoziladi: bot qayta ishga tushsa ham davom ettirish mumkin
bot.use(async (ctx, next) => {
  try {
    await next();
  } finally {
    await drafts.save(ctx.from!.id);
  }
});

async function startDraft(ctx: MyContext) {
  const a = ctx.actor;
  if (!isStaff(a)) return;
  const old = drafts.get(ctx.from!.id);
  if (old?.photoTimer) clearTimeout(old.photoTimer);
  prompts.delete(ctx.from!.id);
  const d = newDraft();
  drafts.set(ctx.from!.id, d);
  await ask(ctx, d);
}

bot.command("yangi", startDraft);
bot.hears(MENU.add, startDraft);
bot.command("royxat", (ctx) => showList(ctx, ctx.match.trim() || undefined));
bot.hears(MENU.list, (ctx) => showList(ctx));
bot.hears(MENU.help, sendStart);
bot.hears(MENU.app, async (ctx) => {
  if (!miniAppHttps) return;
  await ctx.reply("Mini App'ni ochish uchun bosing:", { reply_markup: new InlineKeyboard().webApp("🛍 Ochish", miniAppHttps) });
});

async function cancelWork(ctx: MyContext) {
  const d = drafts.get(ctx.from!.id);
  if (d?.photoTimer) clearTimeout(d.photoTimer);
  const had = !!d || !!getPrompt(ctx.from!.id);
  drafts.delete(ctx.from!.id);
  prompts.delete(ctx.from!.id);
  await ctx.reply(had ? "Bekor qilindi." : "Bekor qiladigan ish yo'q.", { reply_markup: menuFor(ctx.actor) });
}
bot.command(["bekor", "cancel"], cancelWork);
bot.hears(CANCEL, cancelWork);
// Narx, tavsif yoki username so'ralganda xabar ostidagi tugma
bot.callbackQuery("pr:cancel", async (ctx) => {
  await ctx.answerCallbackQuery();
  const had = !!getPrompt(ctx.from.id);
  prompts.delete(ctx.from.id);
  await ctx.editMessageText(had ? "Bekor qilindi." : "Bu so'rov allaqachon yopilgan.").catch(() => {});
});

bot.hears(MENU.admin, (ctx) => (ctx.actor.kind === "super" ? showAdminPanel(ctx) : undefined));

// Pastki paneldan to'g'ridan-to'g'ri: avval Boshqaruv ochib, keyin ichki tugmani bosish shart emas
bot.hears(MENU.channel, async (ctx) => {
  if (ctx.actor.kind !== "super") return;
  const newState = await toggleChannel();
  await ctx.reply(newState ? "✅ Kanalga e'lon yoqildi." : "⛔ Kanalga e'lon o'chirildi.");
  await showAdminPanel(ctx);
});
bot.hears(MENU.contact, (ctx) => (ctx.actor.kind === "super" ? promptContactUsername(ctx) : undefined));

// ----- Sotuvchi tugmalari -----

bot.callbackQuery("ad:ch", async (ctx) => {
  if (ctx.actor.kind !== "super") return ctx.answerCallbackQuery({ text: "Ruxsat yo'q" });
  const newState = await toggleChannel();
  await ctx.answerCallbackQuery({ text: newState ? "Kanalga e'lon yoqildi" : "Kanalga e'lon o'chirildi" });
  await showAdminPanel(ctx, true);
});

bot.callbackQuery("ad:un", async (ctx) => {
  if (ctx.actor.kind !== "super") return ctx.answerCallbackQuery({ text: "Ruxsat yo'q" });
  await ctx.answerCallbackQuery();
  await promptContactUsername(ctx);
});

// Fayl ko'rinishidagi rasmni kanalga rasm qilib qayta yuborib bo'lmaydi: oddiy rasm qilib yuborishni so'raymiz
bot.on("message:document", (ctx) =>
  ctx.reply("Rasmni fayl emas, oddiy rasm (📷 Photo) qilib yuboring: yuborishda «Siqish / Compress» belgisini qoldiring."),
);

const photosDoneKeyboard = (d: Draft) =>
  new InlineKeyboard().text(`✅ Tayyor (${d.photos.length} ta rasm)`, "w:photos-done");

async function sendPhotosNotice(uid: number, d: Draft) {
  const more = d.photos.length >= MAX_PHOTOS ? "Rasmlar soni chegarasiga yetdi." : "Yana rasm yuborishingiz mumkin.";
  await bot.api.sendMessage(uid, `📸 ${d.photos.length} ta rasm qabul qilindi. ${more}`, {
    reply_markup: photosDoneKeyboard(d),
  });
}

// Rasmlar. Bo'sh turganda rasm yuborilsa, yangi telefon boshlanadi (sotuvchi uchun).
bot.on("message:photo", async (ctx) => {
  const uid = ctx.from.id;
  const fileId = ctx.message.photo.at(-1)?.file_id;
  if (!fileId) return;

  let d = drafts.get(uid);
  if (!d) {
    d = newDraft();
    drafts.set(uid, d);
    await ctx.reply("➕ Yangi telefon boshlandi.", { reply_markup: cancelPanel() });
  }
  if (d.step !== "photos") {
    return ctx.reply("Hozir rasm emas, boshqa ma'lumot kutilyapti. Qaytadan boshlash uchun «Bekor qilish»ni bosing, so'ng rasm yuboring.");
  }
  if (d.photos.length >= MAX_PHOTOS) return;
  d.photos.push(fileId);

  // Albomdagi har bir rasmga alohida javob bermaslik uchun biroz kutamiz
  if (d.photoTimer) clearTimeout(d.photoTimer);
  const draft = d;
  d.photoTimer = setTimeout(() => {
    draft.photoTimer = undefined;
    if (drafts.get(uid) !== draft || draft.step !== "photos") return;
    sendPhotosNotice(uid, draft)
      .then(() => drafts.save(uid))
      .catch(console.error);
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

// Tugma orqali javoblar
bot.callbackQuery(/^w:(skip|brand:.+|storage:.+|cond:(NEW|USED)|inst:(yes|no))$/, async (ctx) => {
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
  else if (kind === "inst" && d.step === "installment") d.installment = value === "yes";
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
    .text("Rasmlar", "w:f:photos")
    .text("Bo'lib to'lash", "w:f:installment");
  await ctx.editMessageText("Nimani o'zgartiramiz?", { reply_markup: kb });
});

bot.callbackQuery(/^w:f:(name|brand|price|storage|color|condition|description|photos|installment)$/, async (ctx) => {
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
  if (!isStaff(ctx.actor)) return ctx.answerCallbackQuery({ text: "Ruxsat yo'q" });
  d.publishing = true;
  await drafts.save(ctx.from.id); // shu yerdan keyin bot to'xtab qolsa, qayta ishga tushganda davom ettirish taklif qilinadi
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
    if (!isStaff(ctx.actor)) {
      prompts.delete(uid);
      return ctx.reply("Ruxsat yo'q.");
    }
    const username = parseUsername(text);
    if (!username) return ctx.reply("Username noto'g'ri. Masalan: @mobil_olam (5–32 belgi, lotin harflari, raqam va _).");
    await setContact(username);
    prompts.delete(uid);
    await refreshApp();
    await ctx.reply(`✅ Endi xaridorlar @${username} ga yozadi. Kanal e'lonlari yangilanmoqda…`);
    refreshChannelPosts().catch((e) => console.error("Kanal e'lonlarini yangilab bo'lmadi:", e));
    return showAdminPanel(ctx);
  }

  const d = drafts.get(uid);
  if (!d) {
    if (text.startsWith("/")) return sendStart(ctx);
    return showList(ctx, text.slice(0, 60));
  }
  switch (d.step) {
    case "photos":
      if (!d.photos.length) return ctx.reply("Avval rasm yuboring.");
      return ctx.reply("Rasmlar tayyor bo'lsa, «Tayyor» tugmasini bosing.", { reply_markup: photosDoneKeyboard(d) });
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
    case "installment":
      return ctx.reply("Tugmalardan birini bosing: Ha yoki Yo'q.");
    case "confirm":
      return ctx.reply("Yuqoridagi tugmalardan birini bosing: E'lon qilish, Tahrirlash yoki Bekor qilish.");
  }
  advance(d);
  await ask(ctx, d);
});

// ----- Ro'yxatdagi telefon: tahrirlash / sotildi / o'chirish  -----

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
      `💰 <b>${escapeHtml(p.name)}</b>, hozirgi narxi: ${formatPrice(p.price)} so'm.\nYangi narxni yozing (masalan <i>12,5 mln</i>).`,
      { parse_mode: "HTML", reply_markup: new InlineKeyboard().text(CANCEL, "pr:cancel") },
    );
  }
  if (ctx.match[1] === "clear") {
    prompts.delete(ctx.from.id);
    await ctx.editMessageReplyMarkup().catch(() => {});
    return updateProduct(ctx, p.id, { description: "" });
  }
  setPrompt(ctx.from.id, { kind: "productDescription", productId: p.id });
  const kb = new InlineKeyboard();
  if (p.description) kb.text("🧹 Tavsifni olib tashlash", `ed:clear:${p.id}`).row();
  kb.text(CANCEL, "pr:cancel");
  if (p.description) await ctx.reply(`📝 Hozirgi tavsif:\n\n${p.description}`);
  return ctx.reply("Yangi tavsifni to'liq yozing.", { reply_markup: kb });
});

bot.callbackQuery(/^(sold|back):(.+)$/, async (ctx) => {
  const sold = ctx.match[1] === "sold";
  const existing = await loadProduct(ctx, ctx.match[2]);
  if (!existing) return ctx.answerCallbackQuery({ text: "Topilmadi yoki ruxsat yo'q" });
  const p = await db.$transaction(async (tx) => {
    const updated = await tx.product.update({
      where: { id: existing.id },
      data: { stock: sold ? 0 : Math.max(1, existing.stock) },
      include: { seller: true },
    });
    await recordSale(tx, updated, sold);
    return updated;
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

bot.callbackQuery(/^inst:(on|off):(.+)$/, async (ctx) => {
  const on = ctx.match[1] === "on";
  const existing = await loadProduct(ctx, ctx.match[2]);
  if (!existing) return ctx.answerCallbackQuery({ text: "Topilmadi yoki ruxsat yo'q" });
  const p = await db.product.update({ where: { id: existing.id }, data: { installment: on }, include: { seller: true } });
  await ctx.answerCallbackQuery({ text: on ? "Bo'lib to'lash yoqildi" : "Bo'lib to'lash o'chirildi" });
  await refreshApp();
  const noTerms = on && !(await getInstallmentTerms(db)).length;
  await editCard(
    ctx,
    p,
    noTerms ? "⚠️ Hisob ko'rinishi uchun Mini App → Admin → Sozlamalar bo'limida muddat va foizlarni kiriting." : "✅ Mini App'da yangilandi.",
  );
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

// Bot to'xtaganda joylash yoki rasm qabul qilish uzilib qolgan bo'lsa, egasiga davom ettirish tugmasini yuboradi.
// Boshqa chala e'lonlar jimgina tiklanadi: suhbat to'xtagan joyidan davom etadi.
async function resumeInterrupted({ uid, draft, interrupted }: Restored) {
  if (!interrupted) return;
  if (interrupted === "photos") await sendPhotosNotice(uid, draft);
  else {
    const name = escapeHtml(draft.name ?? "Telefon");
    const product = draft.productId ? await db.product.findUnique({ where: { id: draft.productId } }) : null;
    if (product && (product.telegramMessageIds.length || !(await channelAllowed()))) {
      drafts.delete(uid);
      await bot.api.sendMessage(uid, `✅ <b>${name}</b> Mini App'ga qo'shilgan.`, { parse_mode: "HTML", reply_markup: menuFor(actorFor(uid)) });
    } else {
      const text = product
        ? `⚠️ Bot qayta ishga tushdi. <b>${name}</b> Mini App'ga qo'shilgan, lekin kanal e'loni yakunlanmay qolgan bo'lishi mumkin. Avval kanalni tekshiring: e'lon chiqmagan bo'lsa, joylang.`
        : `⚠️ Bot qayta ishga tushdi, <b>${name}</b> hali joylanmagan. Ma'lumotlar saqlangan.`;
      const kb = new InlineKeyboard()
        .text(product ? "📣 Kanalga joylash" : "🔁 Joylash", "w:pub")
        .text(product ? "Shart emas" : "❌ Bekor qilish", "w:cancel");
      await bot.api.sendMessage(uid, text, { parse_mode: "HTML", reply_markup: kb });
    }
  }
  await drafts.save(uid);
}

const STOP_WAIT_MS = 20_000; // to'xtatilganda boshlangan ishlar (rasm yuklash) tugashini shuncha kutamiz

async function main() {
  await db.$connect();
  await bot.init();
  botUsername = bot.botInfo.username ?? "";
  await bot.api.setMyCommands(
    [
      { command: "start", description: "Boshlash" },
      { command: "yangi", description: "Yangi telefon qo'shish" },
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

  // Xabarlarni qabul qilishdan oldin tiklaymiz: aks holda birinchi javob e'lonsiz qabul qilinadi
  const restored = await drafts.load(SUPERADMIN_IDS);
  for (const r of restored) {
    await resumeInterrupted(r).catch((e) => console.error("Chala e'lon haqida yozib bo'lmadi:", e instanceof Error ? e.message : e));
  }

  await bot.api.deleteWebhook();
  const runner = run(bot, { runner: { fetch: { allowed_updates: ["message", "callback_query"] } } });
  handleStop(runner);
  console.log(`Bot ishga tushdi: @${botUsername}. Superadminlar: ${[...SUPERADMIN_IDS].join(", ")}`);
  await runner.task();
}

function handleStop(runner: RunnerHandle) {
  let stopping = false;
  const stop = async () => {
    if (stopping) return; // npm va pm2 signalni bir necha marta yuborishi mumkin
    stopping = true;
    await runner.stop();
    const deadline = Date.now() + STOP_WAIT_MS;
    while (runner.size() > 0 && Date.now() < deadline) await sleep(100);
    await drafts.flush();
    await db.$disconnect();
    process.exit(0);
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
