// Telegram e'lon boti: admin botga telefon ma'lumotini yuboradi -> bot uni saytga joylaydi
// va kanalga e'lon tashlaydi. Ishga tushirish: npm run bot  (long polling, alohida jarayon)
import "dotenv/config";
import { Bot, InlineKeyboard, Keyboard, GrammyError, type Context } from "grammy";
import type { InputMediaPhoto, Message } from "grammy/types";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Product } from "../src/generated/prisma/client";
import { slugify } from "../src/lib/slug";
import { formatPrice, conditionLabels } from "../src/lib/format";
import { buildCaption, escapeHtml, guessBrand, imageIdFromUrl, parsePrice, type AdFields } from "./text";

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
const CHANNEL_ID = required("TELEGRAM_CHANNEL_ID");
const ADMIN_IDS = new Set(
  required("TELEGRAM_ADMIN_IDS")
    .split(/[,\s]+/)
    .filter(Boolean)
    .map(Number)
    .filter(Number.isSafeInteger),
);
required("DATABASE_URL");
const SITE_URL = (process.env.SITE_URL || process.env.AUTH_URL || "").replace(/\/+$/, "");
const SITE_INTERNAL_URL = (process.env.SITE_INTERNAL_URL || SITE_URL).replace(/\/+$/, "");
const REVALIDATE_SECRET = process.env.REVALIDATE_SECRET ?? "";
// Faqat sinov uchun: soxta Telegram serveri manzili
const API_ROOT = (process.env.TELEGRAM_API_ROOT || "https://api.telegram.org").replace(/\/+$/, "");

const MAX_PHOTOS = 10;
const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
const TELEGRAM_SETTING_KEY = "adminTelegram"; // src/lib/settings.ts bilan bir xil

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
const bot = new Bot(TOKEN, { client: { apiRoot: API_ROOT } });

// Telegram tugmalarida faqat ochiq (https) manzil ishlaydi
const publicSite = /^https:\/\//.test(SITE_URL) ? SITE_URL : null;
const productUrl = (slug: string) => (publicSite ? `${publicSite}/phones/${slug}` : null);

// ---------- Yangi telefon qo'shish suhbati ----------

type Step = "photos" | "name" | "brand" | "price" | "storage" | "color" | "condition" | "description" | "confirm";
const ORDER: Step[] = ["photos", "name", "brand", "price", "storage", "color", "condition", "description", "confirm"];

type Draft = {
  step: Step;
  editing: boolean; // bitta maydonni tahrirlayapti: javobdan keyin tasdiqlashga qaytadi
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
};

const drafts = new Map<number, Draft>();

const MENU = new Keyboard().text("➕ Yangi telefon").text("📋 Ro'yxat").resized().persistent();
const SKIP = "w:skip";

function newDraft(): Draft {
  return { step: "photos", editing: false, photos: [] };
}

function advance(d: Draft) {
  if (d.editing) d.step = "confirm";
  else d.step = ORDER[ORDER.indexOf(d.step) + 1] ?? "confirm";
}

function draftFields(d: Draft): AdFields {
  return {
    name: d.name ?? "",
    brand: d.brand ?? "",
    price: d.price ?? 0,
    storage: d.storage,
    color: d.color,
    condition: d.condition ?? "NEW",
    description: d.description,
  };
}

async function existingBrands() {
  const rows = await db.product.groupBy({ by: ["brand"], orderBy: { _count: { brand: "desc" } }, take: 8 });
  return rows.map((r) => r.brand);
}

async function ask(ctx: Context, d: Draft) {
  const kb = new InlineKeyboard();
  switch (d.step) {
    case "photos":
      return ctx.reply(
        `📸 Telefon rasmlarini yuboring (1–${MAX_PHOTOS} ta, albom qilib yuborsa ham bo'ladi).\nBekor qilish: /bekor`,
        { reply_markup: { remove_keyboard: true } },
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
      return ctx.reply(
        "📝 Qo'shimcha ma'lumot yozing (batareya holati, komplekt, kafolat va h.k.).",
        { reply_markup: kb },
      );
    case "confirm":
      return showPreview(ctx, d);
  }
}

async function showPreview(ctx: Context, d: Draft) {
  const admin = await getAdminUsername();
  const caption = buildCaption(draftFields(d), { productUrl: publicSite, adminUsername: admin });
  const kb = new InlineKeyboard()
    .text("✅ E'lon qilish", "w:pub")
    .row()
    .text("✏️ Tahrirlash", "w:edit")
    .text("❌ Bekor qilish", "w:cancel");
  await ctx.replyWithPhoto(d.photos[0], { caption, parse_mode: "HTML" });
  return ctx.reply(
    `Kanalga shunday chiqadi (${d.photos.length} ta rasm bilan). Saytga ham joylanadi. Tasdiqlaysizmi?`,
    { reply_markup: kb },
  );
}

async function getAdminUsername() {
  const row = await db.setting.findUnique({ where: { key: TELEGRAM_SETTING_KEY } });
  return row?.value ?? null;
}

// ---------- Saytga yozish va kanalga e'lon ----------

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

async function refreshSite() {
  if (!SITE_INTERNAL_URL || !REVALIDATE_SECRET) return false;
  try {
    const res = await fetch(`${SITE_INTERNAL_URL}/api/revalidate`, {
      method: "POST",
      headers: { "x-revalidate-secret": REVALIDATE_SECRET },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) console.error(`Sayt keshini yangilab bo'lmadi: ${res.status}`);
    return res.ok;
  } catch (e) {
    console.error("Sayt keshini yangilab bo'lmadi:", e instanceof Error ? e.message : e);
    return false;
  }
}

function channelKeyboard(p: Product, admin: string | null, sold: boolean) {
  const url = productUrl(p.slug);
  const kb = new InlineKeyboard();
  if (url) kb.url("🌐 Saytda ko'rish", url);
  if (admin && !sold) kb.url("✉️ Admin bilan bog'lanish", `https://t.me/${admin}`);
  return kb.inline_keyboard[0]?.length ? kb : undefined;
}

function productFields(p: Product): AdFields {
  return {
    name: p.name,
    brand: p.brand,
    price: p.price,
    storage: p.storage,
    color: p.color,
    condition: p.condition,
    description: p.description,
  };
}

// Kanalga e'lon: 1 ta rasm bo'lsa tugmalar bilan, bir nechta bo'lsa albom (albomga tugma qo'yib bo'lmaydi)
async function postToChannel(p: Product, photoIds: string[]) {
  const admin = await getAdminUsername();
  const caption = buildCaption(productFields(p), { productUrl: productUrl(p.slug), adminUsername: admin });
  let messages: Message[];
  if (photoIds.length === 1) {
    messages = [
      await bot.api.sendPhoto(CHANNEL_ID, photoIds[0], {
        caption,
        parse_mode: "HTML",
        reply_markup: channelKeyboard(p, admin, false),
      }),
    ];
  } else {
    const media: InputMediaPhoto[] = photoIds.map((id, i) =>
      i === 0 ? { type: "photo", media: id, caption, parse_mode: "HTML" } : { type: "photo", media: id },
    );
    messages = await bot.api.sendMediaGroup(CHANNEL_ID, media);
  }
  return messages;
}

async function updateChannelPost(p: Product, sold: boolean) {
  const first = p.telegramMessageIds[0];
  if (!first) return "none" as const;
  const admin = await getAdminUsername();
  const caption = buildCaption(productFields(p), { productUrl: productUrl(p.slug), adminUsername: admin, sold });
  try {
    await bot.api.editMessageCaption(CHANNEL_ID, first, {
      caption,
      parse_mode: "HTML",
      reply_markup: p.telegramMessageIds.length === 1 ? channelKeyboard(p, admin, sold) : undefined,
    });
    return "ok" as const;
  } catch (e) {
    if (e instanceof GrammyError && /not modified/i.test(e.description)) return "ok" as const;
    console.error("Kanal e'lonini tahrirlab bo'lmadi:", e instanceof Error ? e.message : e);
    return "failed" as const;
  }
}

function channelLink(m: Message) {
  return m.chat.type === "channel" && m.chat.username ? `https://t.me/${m.chat.username}/${m.message_id}` : null;
}

async function publish(ctx: Context, d: Draft) {
  const status = await ctx.reply("⏳ Saytga joylanmoqda…");
  const editStatus = (text: string, extra: object = {}) =>
    ctx.api.editMessageText(status.chat.id, status.message_id, text, extra).catch(() => ctx.reply(text, extra));

  // 1) Rasmlarni yuklab, sayt bazasiga yozish
  const imageUrls: string[] = [];
  for (const fileId of d.photos) {
    const { data, mimeType } = await downloadPhoto(fileId);
    const img = await db.image.create({ data: { mimeType, data } });
    imageUrls.push(`/api/images/${img.id}`);
  }
  const slug = await uniqueSlug(d);
  let product = await db.product.create({
    data: {
      slug,
      name: d.name!,
      brand: d.brand!,
      price: d.price!,
      storage: d.storage ?? null,
      color: d.color ?? null,
      condition: d.condition ?? "NEW",
      description: d.description ?? "",
      stock: 1,
      images: imageUrls,
    },
  });
  const refreshed = await refreshSite();

  // 2) Kanalga e'lon
  let channelNote: string;
  try {
    const messages = await postToChannel(product, d.photos);
    product = await db.product.update({
      where: { id: product.id },
      data: { telegramMessageIds: messages.map((m) => m.message_id) },
    });
    const link = channelLink(messages[0]);
    channelNote = link ? `📣 Kanalga joylandi: ${link}` : "📣 Kanalga joylandi.";
  } catch (e) {
    const why = e instanceof GrammyError ? e.description : e instanceof Error ? e.message : String(e);
    channelNote = `⚠️ Kanalga joylab bo'lmadi: ${why}\nBot kanalda admin ekanini va TELEGRAM_CHANNEL_ID to'g'riligini tekshiring.`;
  }

  const url = productUrl(product.slug);
  const lines = [
    `✅ <b>${escapeHtml(product.name)}</b> saytga qo'shildi.`,
    url ? `🌐 ${escapeHtml(url)}` : `Sayt manzili: /phones/${product.slug}`,
    refreshed ? null : "ℹ️ Saytda bir oz kechikib ko'rinishi mumkin (REVALIDATE_SECRET sozlanmagan).",
    escapeHtml(channelNote),
  ].filter(Boolean);
  await editStatus(lines.join("\n"), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
  await ctx.reply("Yana telefon qo'shasizmi?", { reply_markup: MENU });
}

// ---------- Ro'yxat va boshqaruv (sotildi / o'chirish) ----------

function shortPrice(n: number) {
  return n >= 1_000_000 ? `${(n / 1_000_000).toFixed(n % 1_000_000 ? 1 : 0).replace(".", ",")} mln` : formatPrice(n);
}

async function showList(ctx: Context, query?: string) {
  const products = await db.product.findMany({
    where: query ? { name: { contains: query, mode: "insensitive" } } : {},
    orderBy: { createdAt: "desc" },
    take: 20,
  });
  if (!products.length) {
    return ctx.reply(query ? `"${query}" bo'yicha telefon topilmadi.` : "Hozircha telefon yo'q.", {
      reply_markup: MENU,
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

function productCard(p: Product) {
  const state = !p.active ? "🚫 Saytda yashirin" : p.stock > 0 ? `🟢 Sotuvda (${p.stock} dona)` : "❌ Sotilgan";
  const lines = [
    `<b>${escapeHtml(p.name)}</b>`,
    [p.storage, p.color, conditionLabels[p.condition]].filter(Boolean).map((s) => escapeHtml(s!)).join(" · "),
    `💰 ${formatPrice(p.price)} so'm`,
    state,
    p.telegramMessageIds.length ? "📣 Kanalda e'lon bor" : "📣 Kanalda e'lon yo'q",
  ];
  const url = productUrl(p.slug);
  if (url) lines.push(`🌐 ${escapeHtml(url)}`);
  const kb = new InlineKeyboard();
  if (p.stock > 0) kb.text("❌ Sotildi", `sold:${p.id}`);
  else kb.text("🔄 Yana sotuvda", `back:${p.id}`);
  kb.text("🗑 O'chirish", `del:${p.id}`);
  return { text: lines.join("\n"), kb };
}

async function editCard(ctx: Context, p: Product, note?: string) {
  const { text, kb } = productCard(p);
  await ctx
    .editMessageText(note ? `${text}\n\n${note}` : text, {
      parse_mode: "HTML",
      reply_markup: kb,
      link_preview_options: { is_disabled: true },
    })
    .catch(() => {});
}

// ---------- Bot ----------

// Faqat ruxsat etilgan adminlar, faqat shaxsiy chatda
bot.use(async (ctx, next) => {
  if (ctx.chat?.type !== "private" || !ctx.from) return;
  if (!ADMIN_IDS.has(ctx.from.id)) {
    if (ctx.message) {
      await ctx.reply(
        `Bu bot faqat do'kon admini uchun.\nSizning Telegram ID: <code>${ctx.from.id}</code>`,
        { parse_mode: "HTML" },
      );
    } else if (ctx.callbackQuery) await ctx.answerCallbackQuery({ text: "Ruxsat yo'q" });
    return;
  }
  await next();
});

const HELP = [
  "Salom! Men do'kon botiman. Qo'shgan telefoningiz saytga joylanadi va kanalga e'lon qilinadi.",
  "",
  "➕ <b>Yangi telefon</b> yoki /yangi: rasm, nom, narx va boshqalarni so'rayman",
  "📋 <b>Ro'yxat</b> yoki /royxat: telefonni sotildi deb belgilash yoki o'chirish",
  "🔎 Telefon nomini yozsangiz, qidirib beraman",
  "/bekor: joriy ishni bekor qilish",
].join("\n");

bot.command(["start", "help"], (ctx) => ctx.reply(HELP, { parse_mode: "HTML", reply_markup: MENU }));

async function startDraft(ctx: Context) {
  const old = drafts.get(ctx.from!.id);
  if (old?.photoTimer) clearTimeout(old.photoTimer);
  const d = newDraft();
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
  drafts.delete(ctx.from!.id);
  await ctx.reply(d ? "Bekor qilindi." : "Bekor qiladigan ish yo'q.", { reply_markup: MENU });
});

// Fayl ko'rinishidagi rasmni kanalga rasm qilib qayta yuborib bo'lmaydi: oddiy rasm qilib yuborishni so'raymiz
bot.on("message:document", (ctx) =>
  ctx.reply("Rasmni fayl emas, oddiy rasm (📷 Photo) qilib yuboring: yuborishda «Siqish / Compress» belgisini qoldiring."),
);

// Rasmlar. Bo'sh turganda rasm yuborilsa, yangi telefon boshlanadi.
bot.on("message:photo", async (ctx) => {
  const uid = ctx.from.id;
  const fileId = ctx.message.photo.at(-1)?.file_id;
  if (!fileId) return;

  let d = drafts.get(uid);
  if (!d) {
    d = newDraft();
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
  await ctx.reply("Bosh menyu", { reply_markup: MENU });
});

bot.callbackQuery("w:pub", async (ctx) => {
  const d = drafts.get(ctx.from.id);
  if (!d || d.step !== "confirm" || d.publishing) return ctx.answerCallbackQuery();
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
  const d = drafts.get(ctx.from.id);
  if (!d) {
    if (text.startsWith("/")) return ctx.reply(HELP, { parse_mode: "HTML", reply_markup: MENU });
    return showList(ctx, text.slice(0, 60));
  }
  switch (d.step) {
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

bot.callbackQuery(/^p:(.+)$/, async (ctx) => {
  await ctx.answerCallbackQuery();
  const p = await db.product.findUnique({ where: { id: ctx.match[1] } });
  if (!p) return ctx.reply("Bu telefon topilmadi (o'chirilgan bo'lishi mumkin).");
  const { text, kb } = productCard(p);
  await ctx.reply(text, { parse_mode: "HTML", reply_markup: kb, link_preview_options: { is_disabled: true } });
});

bot.callbackQuery(/^(sold|back):(.+)$/, async (ctx) => {
  const sold = ctx.match[1] === "sold";
  const existing = await db.product.findUnique({ where: { id: ctx.match[2] } });
  if (!existing) return ctx.answerCallbackQuery({ text: "Topilmadi" });
  const p = await db.product.update({ where: { id: existing.id }, data: { stock: sold ? 0 : Math.max(1, existing.stock) } });
  await ctx.answerCallbackQuery({ text: sold ? "Sotildi deb belgilandi" : "Yana sotuvda" });
  await refreshSite();
  const channel = await updateChannelPost(p, sold);
  const note =
    channel === "ok"
      ? sold
        ? "✅ Saytda «Hozircha tugagan», kanalda «SOTILDI» deb belgilandi."
        : "✅ Saytda va kanalda yana sotuvda."
      : channel === "failed"
        ? "✅ Saytda yangilandi. ⚠️ Kanal e'lonini tahrirlab bo'lmadi."
        : "✅ Saytda yangilandi.";
  await editCard(ctx, p, note);
});

bot.callbackQuery(/^del:(.+)$/, async (ctx) => {
  await ctx.answerCallbackQuery();
  const p = await db.product.findUnique({ where: { id: ctx.match[1] } });
  if (!p) return ctx.reply("Topilmadi.");
  const kb = new InlineKeyboard().text("🗑 Ha, o'chirish", `delok:${p.id}`).text("Yo'q", `p:${p.id}`);
  await ctx.reply(
    `<b>${escapeHtml(p.name)}</b> saytdan o'chirilsinmi? Kanaldagi e'loni ham o'chiriladi. Buni qaytarib bo'lmaydi.`,
    { parse_mode: "HTML", reply_markup: kb },
  );
});

bot.callbackQuery(/^delok:(.+)$/, async (ctx) => {
  const p = await db.product.findUnique({ where: { id: ctx.match[1] } });
  if (!p) return ctx.answerCallbackQuery({ text: "Allaqachon o'chirilgan" });
  await db.product.delete({ where: { id: p.id } });
  const imageIds = p.images.map(imageIdFromUrl).filter((id): id is string => !!id);
  if (imageIds.length) await db.image.deleteMany({ where: { id: { in: imageIds } } });
  await refreshSite();
  let note = "";
  if (p.telegramMessageIds.length) {
    try {
      await bot.api.deleteMessages(CHANNEL_ID, p.telegramMessageIds);
      note = " Kanaldagi e'lon ham o'chirildi.";
    } catch (e) {
      note = ` ⚠️ Kanaldagi e'lonni o'chirib bo'lmadi (${e instanceof GrammyError ? e.description : "xato"}). Uni qo'lda o'chiring.`;
    }
  }
  await ctx.answerCallbackQuery({ text: "O'chirildi" });
  await ctx.editMessageText(`🗑 ${escapeHtml(p.name)} saytdan o'chirildi.${note}`, { parse_mode: "HTML" }).catch(() => {});
});

bot.on("callback_query:data", (ctx) => ctx.answerCallbackQuery({ text: "Bu tugma eskirgan" }));

bot.catch((err) => {
  console.error("Bot xatosi:", err.error);
  err.ctx.reply("⚠️ Kutilmagan xato yuz berdi. Qaytadan urinib ko'ring.").catch(() => {});
});

// ---------- Ishga tushirish ----------

async function main() {
  await db.$connect();
  await bot.api.setMyCommands(
    [
      { command: "yangi", description: "Yangi telefon qo'shish" },
      { command: "royxat", description: "Telefonlar ro'yxati (sotildi / o'chirish)" },
      { command: "bekor", description: "Joriy ishni bekor qilish" },
      { command: "help", description: "Yordam" },
    ],
    { scope: { type: "all_private_chats" } },
  );
  if (!publicSite) console.warn("Ogohlantirish: SITE_URL https:// bilan boshlanmaydi, e'lonlarda sayt havolasi bo'lmaydi.");
  if (!REVALIDATE_SECRET) console.warn("Ogohlantirish: REVALIDATE_SECRET yo'q, yangi telefon saytda 1 soatgacha kechikishi mumkin.");

  const stop = async () => {
    await bot.stop();
    await db.$disconnect();
    process.exit(0);
  };
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);

  await bot.start({
    drop_pending_updates: false,
    allowed_updates: ["message", "callback_query"],
    onStart: (me) => console.log(`Bot ishga tushdi: @${me.username}. Adminlar: ${[...ADMIN_IDS].join(", ")}`),
  });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
