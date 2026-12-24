// Botni haqiqiy PostgreSQL va soxta Telegram bilan sinaydi. Ishga tushirish: TEST_DATABASE_URL=... npm test
// DIQQAT: testlar bazani tozalaydi, shuning uchun alohida baza kerak (.env dagi DATABASE_URL ishlatilmaydi).
import { after, afterEach, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { FakeTelegram } from "./fake-telegram";

const DATABASE_URL = process.env.TEST_DATABASE_URL;
if (!DATABASE_URL) throw new Error("TEST_DATABASE_URL berilmagan (testlar uchun alohida, bo'sh baza)");

const ADMIN = 1001;
const ADMIN2 = 1002;
const BUYER = 2001;
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: DATABASE_URL }) });
let tg: FakeTelegram;
let root: string;
let bot: ChildProcess | null = null;
let log = "";

async function startBot() {
  const since = tg.calls.length;
  const child = spawn(process.execPath, ["--import", "tsx", "bot/index.ts"], {
    env: {
      ...process.env,
      DATABASE_URL,
      TELEGRAM_BOT_TOKEN: "1:SINOV",
      TELEGRAM_ADMIN_IDS: `${ADMIN},${ADMIN2}`,
      TELEGRAM_CHANNEL_ID: "-100500",
      TELEGRAM_API_ROOT: root,
      MINIAPP_URL: "https://sinov.example",
      SITE_URL: "",
      SITE_INTERNAL_URL: "",
      REVALIDATE_SECRET: "",
    },
  });
  bot = child;
  child.stderr.on("data", (d) => (log += d));
  await new Promise<void>((resolve, reject) => {
    child.stdout.on("data", (d) => /Bot ishga tushdi/.test(String(d)) && resolve());
    child.on("exit", (code) => reject(new Error(`Bot to'xtadi (${code}): ${log}`)));
  });
  return since;
}

async function stopBot(signal: NodeJS.Signals) {
  const child = bot;
  bot = null;
  if (!child || child.exitCode !== null || child.signalCode) return child?.exitCode;
  const done = new Promise<number | null>((r) => child.on("exit", (code) => r(code)));
  child.kill(signal);
  return done;
}

// Yangi e'lonni tasdiqlash bosqichigacha olib boradi
async function fillDraft(uid: number, name: string, photos: string[]) {
  let at = tg.calls.length;
  const step = async (update: Record<string, unknown>, expect: RegExp) => {
    at = tg.calls.length;
    tg.push(update);
    await tg.waitFor(uid, expect, at);
  };
  await step(tg.text(uid, "/yangi"), /rasmlarini yuboring/);
  at = tg.calls.length;
  tg.push(...photos.map((p) => tg.photo(uid, p)));
  await tg.waitFor(uid, new RegExp(`${photos.length} ta rasm qabul`), at);
  await step(tg.press(uid, "w:photos-done"), /nomini yozing/);
  await step(tg.text(uid, name), /Brendini/);
  await step(tg.press(uid, "w:brand:Apple"), /Narxini/);
  await step(tg.text(uid, "5 mln"), /Xotirasi/);
  await step(tg.press(uid, "w:skip"), /Rangini/);
  await step(tg.press(uid, "w:skip"), /Holati/);
  await step(tg.press(uid, "w:cond:NEW"), /Qo'shimcha/);
  await step(tg.press(uid, "w:skip"), /Tasdiqlaysizmi/);
}

async function imageNames(images: string[]) {
  const rows = await db.image.findMany({ where: { id: { in: images.map((u) => u.split("/").pop()!) } } });
  return images.map((u) => Buffer.from(rows.find((r) => u.endsWith(r.id))!.data).toString().replace("rasm:", ""));
}

before(async () => {
  tg = new FakeTelegram();
  root = await tg.start();
});

beforeEach(async () => {
  await db.product.deleteMany();
  await db.sale.deleteMany();
  await db.image.deleteMany();
  await db.botDraft.deleteMany();
  await db.member.deleteMany();
  await db.setting.deleteMany();
  tg.fileDelayMs = 0;
  tg.editDelaysMs = [];
  tg.captions.clear();
  tg.calls = [];
  log = "";
});

afterEach(async () => {
  await stopBot("SIGKILL");
});

after(async () => {
  tg.stop();
  await db.$disconnect();
});

test("bir admin rasm yuklayotganda xaridor kutib qolmaydi", async () => {
  await startBot();
  await fillDraft(ADMIN, "iPhone 15", ["a1", "a2", "a3"]);
  tg.fileDelayMs = 700;
  const at = tg.calls.length;
  tg.push(tg.press(ADMIN, "w:pub"));
  await tg.waitFor(ADMIN, /Joylanmoqda/, at);
  tg.push(tg.text(BUYER, "/start"));
  const buyer = await tg.waitFor(BUYER, /Salom/, at);
  const done = await tg.waitFor(ADMIN, /Mini App'ga qo'shildi/, at);
  assert.ok(buyer.at < done.at, "xaridor javobni yuklash tugamasdan olishi kerak");
});

test("albom rasmlari va bitta odamning xabarlari tartibini saqlaydi", async () => {
  await startBot();
  const photos = Array.from({ length: 10 }, (_, i) => `r${i}`);
  await fillDraft(ADMIN, "Galaxy S24", photos);
  // Joylash va undan keyingi buyruq bir vaqtda keladi: buyruq joylash tugaganidan keyin bajariladi
  tg.fileDelayMs = 50;
  const at = tg.calls.length;
  tg.push(tg.press(ADMIN, "w:pub"), tg.text(ADMIN, "/royxat"));
  const list = await tg.waitFor(ADMIN, /Oxirgi telefonlar/, at);
  assert.match(JSON.stringify(list.body.reply_markup), /Galaxy S24/);
  const [p] = await db.product.findMany();
  assert.deepEqual(await imageNames(p.images), photos);
  assert.equal(p.telegramMessageIds.length, 10);
  assert.equal(await db.botDraft.count(), 0);
});

test("chala e'lon bot to'satdan o'chib qayta yonganda davom etadi", async () => {
  await startBot();
  let at = tg.calls.length;
  tg.push(tg.photo(ADMIN, "x1"), tg.photo(ADMIN, "x2"));
  await tg.waitFor(ADMIN, /2 ta rasm qabul/, at);
  at = tg.calls.length;
  tg.push(tg.press(ADMIN, "w:photos-done"));
  await tg.waitFor(ADMIN, /nomini yozing/, at);
  await new Promise((r) => setTimeout(r, 200));
  await stopBot("SIGKILL");
  await startBot();
  at = tg.calls.length;
  tg.push(tg.text(ADMIN, "Pixel 8"));
  await tg.waitFor(ADMIN, /Brendini/, at);
  const row = await db.botDraft.findUniqueOrThrow({ where: { telegramId: BigInt(ADMIN) } });
  assert.deepEqual((row.data as { photos: string[] }).photos, ["x1", "x2"]);
});

test("rasm qabul qilinayotganda o'chsa, «Tayyor» tugmasi qayta yuboriladi", async () => {
  await startBot();
  tg.push(tg.photo(ADMIN, "y1"));
  for (let i = 0; i < 100 && !(await db.botDraft.count()); i++) await new Promise((r) => setTimeout(r, 10));
  await stopBot("SIGKILL");
  const at = await startBot();
  await tg.waitFor(ADMIN, /1 ta rasm qabul/, at);
});

test("joylash uzilib qolsa, qayta urinish bitta telefon yaratadi", async () => {
  await startBot();
  await fillDraft(ADMIN, "Redmi 13", ["z1", "z2"]);
  tg.fileDelayMs = 1000;
  let at = tg.calls.length;
  tg.push(tg.press(ADMIN, "w:pub"));
  await tg.waitFor(ADMIN, /Joylanmoqda/, at);
  await stopBot("SIGKILL");
  tg.fileDelayMs = 0;
  at = await startBot();
  await tg.waitFor(ADMIN, /hali joylanmagan/, at);
  tg.push(tg.press(ADMIN, "w:pub"));
  await tg.waitFor(ADMIN, /Mini App'ga qo'shildi/, at);
  assert.equal(await db.product.count(), 1);
});

test("telefon bazaga yozilib, kanalga chiqmay qolgan bo'lsa, ikkinchi telefon yaratilmaydi", async () => {
  await db.member.create({ data: { telegramId: BigInt(ADMIN) } });
  await db.product.create({ data: { id: "tayyor", slug: "poco", name: "Poco", brand: "Xiaomi", price: 2000, sellerId: BigInt(ADMIN), stock: 1 } });
  const data = { step: "confirm", editing: false, photos: ["k1"], name: "Poco", brand: "Xiaomi", price: 2000, productId: "tayyor", publishing: true };
  await db.botDraft.create({ data: { telegramId: BigInt(ADMIN), data } });
  const at = await startBot();
  await tg.waitFor(ADMIN, /kanal e'loni yakunlanmay/, at);
  tg.push(tg.press(ADMIN, "w:pub"));
  await tg.waitFor(ADMIN, /Mini App'ga qo'shildi/, at);
  assert.equal(await db.product.count(), 1);
  assert.equal((await db.product.findFirstOrThrow()).telegramMessageIds.length, 1);
});

test("«bo'lib to'lash» javobi restartdan keyin ham saqlanadi", async () => {
  await db.member.create({ data: { telegramId: BigInt(ADMIN) } });
  const data = { step: "confirm", editing: false, photos: ["b1"], name: "Vivo Y36", brand: "Vivo", price: 2000, installment: true, productId: "bolib" };
  await db.botDraft.create({ data: { telegramId: BigInt(ADMIN), data } });
  await startBot();
  const at = tg.calls.length;
  tg.push(tg.press(ADMIN, "w:pub"));
  await tg.waitFor(ADMIN, /Mini App'ga qo'shildi/, at);
  assert.equal((await db.product.findUniqueOrThrow({ where: { id: "bolib" } })).installment, true);
});

async function addPhone(id: string) {
  await db.member.upsert({ where: { telegramId: BigInt(ADMIN) }, update: {}, create: { telegramId: BigInt(ADMIN) } });
  await db.product.create({
    data: { id, slug: id, name: "Poco X6", brand: "Xiaomi", price: 2000, sellerId: BigInt(ADMIN), stock: 1, telegramMessageIds: [77] },
  });
}

test("«Sotildi» ikki marta va ikki admindan bir vaqtda bosilsa ham bitta sotuv yoziladi", async () => {
  await addPhone("poco");
  await startBot();
  const at = tg.calls.length;
  tg.push(...[ADMIN, ADMIN, ADMIN2, ADMIN2].map((u) => tg.press(u, "sold:poco")));
  await tg.waitCount("answerCallbackQuery", 4, at);
  assert.equal(await db.sale.count(), 1);
  assert.equal((await db.product.findUniqueOrThrow({ where: { id: "poco" } })).stock, 0);
  assert.doesNotMatch(log, /Bot xatosi/);
});

test("bir admin narxni, ikkinchisi «Sotildi»ni bir vaqtda bossa, kanalda oxirgi holat qoladi", async () => {
  await addPhone("poco");
  await startBot();
  let at = tg.calls.length;
  tg.push(tg.press(ADMIN, "ed:price:poco"));
  await tg.waitFor(ADMIN, /Yangi narxni yozing/, at);
  at = tg.calls.length;
  tg.editDelaysMs = [400]; // narx yangilanishi kanalga sekin yetadi
  tg.push(tg.text(ADMIN, "3 mln"), tg.press(ADMIN2, "sold:poco"));
  await tg.waitCount("editMessageCaption", 2, at);
  await tg.waitFor(ADMIN2, /SOTILDI/, at);
  assert.match(tg.captions.get(77)!, /SOTILDI/);
  assert.match(tg.captions.get(77)!, /3 000 000/);
});

const panel = (c: { body: Record<string, unknown> }) =>
  ((c.body.reply_markup as { keyboard?: { text: string }[][] } | undefined)?.keyboard ?? []).map((row) => row.map((b) => b.text));

test("pastki panel: admin hamma tugmani, e'lon paytida faqat bekor qilishni, xaridor Mini App'ni ko'radi", async () => {
  await startBot();
  const send = async (uid: number, text: string, expect: RegExp) => {
    const at = tg.calls.length;
    tg.push(tg.text(uid, text));
    return tg.waitFor(uid, expect, at);
  };
  const menu = [
    ["➕ Yangi telefon", "📋 Ro'yxat"],
    ["⚙️ Boshqaruv", "ℹ️ Yordam"],
    ["📣 Kanalga e'lon", "✉️ Aloqa"],
    ["🛍 Mini App"],
  ];
  assert.deepEqual(panel(await send(ADMIN, "/start", /Salom/)), menu);
  assert.deepEqual(panel(await send(ADMIN, "ℹ️ Yordam", /Salom/)), menu);
  assert.match(JSON.stringify((await send(ADMIN, "🛍 Mini App", /ochish uchun/)).body.reply_markup), /inline_keyboard.*web_app/);
  assert.deepEqual(panel(await send(ADMIN, "➕ Yangi telefon", /rasmlarini yuboring/)), [["❌ Bekor qilish"]]);
  assert.deepEqual(panel(await send(ADMIN, "❌ Bekor qilish", /^Bekor qilindi/)), menu);
  assert.equal(await db.botDraft.count(), 0);
  await send(ADMIN, "⚙️ Boshqaruv", /Boshqaruv/);
  assert.match(JSON.stringify((await send(BUYER, "/start", /Salom/)).body.reply_markup), /inline_keyboard.*web_app/);
});

test("narx so'ralganda bekor qilingach, yozilgan matn narx deb olinmaydi", async () => {
  await addPhone("poco");
  await startBot();
  for (const cancel of [tg.press(ADMIN, "pr:cancel"), tg.text(ADMIN, "/bekor"), tg.text(ADMIN, "❌ Bekor qilish")]) {
    let at = tg.calls.length;
    tg.push(tg.press(ADMIN, "ed:price:poco"));
    await tg.waitFor(ADMIN, /Yangi narxni yozing/, at);
    at = tg.calls.length;
    tg.push(cancel, tg.text(ADMIN, "9 mln"));
    await tg.waitFor(ADMIN, /^Bekor qilindi/, at);
    await tg.waitFor(ADMIN, /telefon topilmadi/, at);
  }
  assert.equal((await db.product.findUniqueOrThrow({ where: { id: "poco" } })).price, 2000);
});

test("oddiy to'xtatishda boshlangan joylash oxirigacha bajariladi", async () => {
  await startBot();
  await fillDraft(ADMIN, "Honor 90", ["h1", "h2"]);
  tg.fileDelayMs = 500;
  const at = tg.calls.length;
  tg.push(tg.press(ADMIN, "w:pub"));
  await tg.waitFor(ADMIN, /Joylanmoqda/, at);
  bot!.kill("SIGTERM"); // signal ikki marta kelishi mumkin
  assert.equal(await stopBot("SIGTERM"), 0);
  const [p] = await db.product.findMany();
  assert.equal(p.telegramMessageIds.length, 2);
  assert.equal(await db.botDraft.count(), 0);
});

test("ikki admin bir vaqtda bir xil telefon qo'shsa, ikkalasi ham joylanadi", async () => {
  await startBot();
  await Promise.all([fillDraft(ADMIN, "iPhone 13", ["q1"]), fillDraft(ADMIN2, "iPhone 13", ["q2"])]);
  const at = tg.calls.length;
  tg.push(tg.press(ADMIN, "w:pub"), tg.press(ADMIN2, "w:pub"));
  await Promise.all([ADMIN, ADMIN2].map((u) => tg.waitFor(u, /Mini App'ga qo'shildi/, at)));
  const slugs = (await db.product.findMany()).map((p) => p.slug).sort();
  assert.deepEqual(slugs, ["iphone-13", "iphone-13-2"]);
});
