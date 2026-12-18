// Namuna ma'lumotlar: admin foydalanuvchi va bir nechta telefon.
// Ishga tushirish: npm run seed
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

function normalizePhone(input: string) {
  const digits = input.replace(/\D/g, "");
  const local = digits.startsWith("998") ? digits.slice(3) : digits;
  return local.length === 9 ? `+998${local}` : null;
}

// Haqiqiy rasm o'rniga telefon rangidagi oddiy SVG chizma
function phoneSvg(body: string, accent: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500">
  <rect x="110" y="30" width="180" height="440" rx="36" fill="${body}"/>
  <rect x="122" y="42" width="156" height="416" rx="28" fill="${accent}" opacity="0.9"/>
  <rect x="134" y="54" width="62" height="62" rx="18" fill="${body}"/>
  <circle cx="152" cy="72" r="11" fill="#0d1424"/><circle cx="178" cy="98" r="11" fill="#0d1424"/>
  <circle cx="178" cy="72" r="6" fill="#0d1424" opacity="0.6"/>
</svg>`;
}

const phones = [
  { name: "iPhone 16 Pro Max", brand: "Apple", storage: "256 GB", ram: "8 GB", color: "Desert Titanium", price: 16_900_000, oldPrice: 17_500_000, stock: 4, featured: true, body: "#b9a48c", accent: "#d8c8b4", screen: "6.9\" Super Retina XDR, 120 Hz", camera: "48 + 48 + 12 MP", battery: "4685 mAh", processor: "Apple A18 Pro" },
  { name: "iPhone 15", brand: "Apple", storage: "128 GB", ram: "6 GB", color: "Pushti", price: 10_400_000, stock: 6, body: "#e8c3c8", accent: "#f3dcdf", screen: "6.1\" Super Retina XDR", camera: "48 + 12 MP", battery: "3349 mAh", processor: "Apple A16 Bionic" },
  { name: "iPhone 13", brand: "Apple", storage: "128 GB", ram: "4 GB", color: "Qora", price: 5_900_000, stock: 2, condition: "USED" as const, body: "#2a2d34", accent: "#4a4f5a", screen: "6.1\" OLED", camera: "12 + 12 MP", battery: "3240 mAh, holati 88%", processor: "Apple A15 Bionic" },
  { name: "Samsung Galaxy S24 Ultra", brand: "Samsung", storage: "512 GB", ram: "12 GB", color: "Titanium Gray", price: 15_200_000, oldPrice: 16_300_000, stock: 3, body: "#7d7f84", accent: "#a6a9ae", screen: "6.8\" Dynamic AMOLED 2X", camera: "200 + 50 + 12 + 10 MP", battery: "5000 mAh", processor: "Snapdragon 8 Gen 3" },
  { name: "Samsung Galaxy A55", brand: "Samsung", storage: "256 GB", ram: "8 GB", color: "Ko'k", price: 4_800_000, stock: 10, body: "#9fb6d9", accent: "#c4d4ec", screen: "6.6\" Super AMOLED, 120 Hz", camera: "50 + 12 + 5 MP", battery: "5000 mAh", processor: "Exynos 1480" },
  { name: "Samsung Galaxy A15", brand: "Samsung", storage: "128 GB", ram: "6 GB", color: "Sariq", price: 2_150_000, stock: 12, body: "#e9d77e", accent: "#f4e8ad", screen: "6.5\" Super AMOLED", camera: "50 + 5 + 2 MP", battery: "5000 mAh", processor: "Helio G99" },
  { name: "Xiaomi Redmi Note 13 Pro", brand: "Xiaomi", storage: "256 GB", ram: "8 GB", color: "Binafsha", price: 3_900_000, stock: 8, body: "#8f7bb8", accent: "#b9abd6", screen: "6.67\" AMOLED, 120 Hz", camera: "200 + 8 + 2 MP", battery: "5100 mAh", processor: "Helio G99-Ultra" },
  { name: "Xiaomi 14T", brand: "Xiaomi", storage: "512 GB", ram: "12 GB", color: "Titan ko'k", price: 7_600_000, stock: 0, body: "#5b7590", accent: "#8aa2bb", screen: "6.67\" AMOLED, 144 Hz", camera: "50 + 50 + 12 MP", battery: "5000 mAh", processor: "Dimensity 8300-Ultra" },
  { name: "Redmi 13C", brand: "Xiaomi", storage: "128 GB", ram: "4 GB", color: "Yashil", price: 1_450_000, stock: 15, body: "#7fae9a", accent: "#b3d3c4", screen: "6.74\" IPS, 90 Hz", camera: "50 + 2 MP", battery: "5000 mAh", processor: "Helio G85" },
  { name: "Google Pixel 8", brand: "Google", storage: "128 GB", ram: "8 GB", color: "Oq", price: 6_300_000, stock: 1, condition: "USED" as const, body: "#e6e4df", accent: "#f5f4f1", screen: "6.2\" OLED, 120 Hz", camera: "50 + 12 MP", battery: "4575 mAh", processor: "Google Tensor G3" },
];

function slugify(text: string) {
  return text.toLowerCase().replace(/['ʻʼ‘’`]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

async function main() {
  const adminPhone = normalizePhone(process.env.ADMIN_PHONE ?? "");
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (adminPhone && adminPassword) {
    await db.user.upsert({
      where: { phone: adminPhone },
      update: { role: "ADMIN" },
      create: {
        phone: adminPhone,
        name: "Admin",
        role: "ADMIN",
        passwordHash: await bcrypt.hash(adminPassword, 10),
      },
    });
    console.log(`Admin: ${adminPhone}`);
  } else {
    console.warn("ADMIN_PHONE yoki ADMIN_PASSWORD berilmagan: admin yaratilmadi. Ularni .env ga yozing.");
  }

  if (process.env.SEED_SAMPLE_PRODUCTS === "false") return;

  for (const p of phones) {
    const slug = slugify(`${p.name} ${p.storage} ${p.color}`);
    if (await db.product.findUnique({ where: { slug } })) continue;
    const image = await db.image.create({
      data: { mimeType: "image/svg+xml", data: Buffer.from(phoneSvg(p.body, p.accent)) },
    });
    await db.product.create({
      data: {
        slug,
        name: p.name,
        brand: p.brand,
        storage: p.storage,
        ram: p.ram,
        color: p.color,
        price: p.price,
        oldPrice: p.oldPrice ?? null,
        stock: p.stock,
        condition: p.condition ?? "NEW",
        featured: p.featured ?? false,
        screen: p.screen,
        camera: p.camera,
        battery: p.battery,
        processor: p.processor,
        images: [`/api/images/${image.id}`],
        description:
          p.condition === "USED"
            ? "Ishlatilgan, to'liq tekshirilgan. Korpusida kichik izlar bor, ekrani toza. 1 oy do'kon kafolati."
            : "Yangi, qutisi ochilmagan. Rasmiy kafolat 1 yil. Toshkent bo'ylab yetkazib berish bepul.",
      },
    });
  }
  console.log(`${phones.length} ta namuna telefon tayyor`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
