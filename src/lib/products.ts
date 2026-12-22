import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "./db";
import { getContactUsername } from "./contact";
import { getInstallmentTerms } from "./installments";
import type { Prisma } from "@/generated/prisma/client";

export type ProductFilters = {
  q?: string;
  brand?: string;
  sort?: "new" | "cheap" | "expensive";
  condition?: "NEW" | "USED";
};

const cardSelect = {
  id: true,
  slug: true,
  name: true,
  brand: true,
  price: true,
  oldPrice: true,
  storage: true,
  color: true,
  condition: true,
  stock: true,
  images: true,
} satisfies Prisma.ProductSelect;

export type ProductCard = Prisma.ProductGetPayload<{ select: typeof cardSelect }>;

// Faol telefonlar ko'rinadi
function baseWhere(filters: ProductFilters): Prisma.ProductWhereInput {
  const where: Prisma.ProductWhereInput = { active: true };
  if (filters.brand) where.brand = { equals: filters.brand, mode: "insensitive" };
  if (filters.condition) where.condition = filters.condition;
  if (filters.q) {
    where.OR = [
      { name: { contains: filters.q, mode: "insensitive" } },
      { brand: { contains: filters.q, mode: "insensitive" } },
      { color: { contains: filters.q, mode: "insensitive" } },
    ];
  }
  return where;
}

// Manzildagi (?q=&brand=...) qiymatlardan filtr: noto'g'ri qiymatlar tashlab yuboriladi
export function parseFilters(raw: Partial<Record<keyof ProductFilters, string | null>>): ProductFilters {
  return {
    q: raw.q?.trim() || undefined,
    brand: raw.brand || undefined,
    sort: (["new", "cheap", "expensive"] as const).find((s) => s === raw.sort),
    condition: (["NEW", "USED"] as const).find((c) => c === raw.condition),
  };
}

const PAGE_SIZE = 24;

// Ro'yxat qismlab beriladi: birinchi qism sahifa bilan, keyingilari pastga surilganda (/api/products)
export async function getProducts(filters: ProductFilters = {}, page = 1) {
  "use cache";
  cacheTag("products");
  cacheLife("hours");

  // id: narxi yoki sanasi bir xil telefonlar qismlar orasida takrorlanmasin va tushib qolmasin
  const orderBy: Prisma.ProductOrderByWithRelationInput[] =
    filters.sort === "cheap"
      ? [{ price: "asc" }, { id: "desc" }]
      : filters.sort === "expensive"
        ? [{ price: "desc" }, { id: "desc" }]
        : [{ stock: "desc" }, { createdAt: "desc" }, { id: "desc" }];

  const where = baseWhere(filters);
  const [total, products] = await Promise.all([
    db.product.count({ where }),
    db.product.findMany({ where, orderBy, select: cardSelect, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE }),
  ]);
  return { products, total, hasMore: page * PAGE_SIZE < total };
}

export async function getBrands() {
  "use cache";
  cacheTag("products");
  cacheLife("hours");
  const rows = await db.product.groupBy({
    by: ["brand"],
    where: baseWhere({}),
    _count: { _all: true },
    orderBy: { brand: "asc" },
  });
  return rows.map((r) => ({ brand: r.brand, count: r._count._all }));
}

export async function getProductBySlug(slug: string) {
  "use cache";
  cacheTag("products", `product:${slug}`);
  cacheLife("hours");
  const product = await db.product.findFirst({
    where: { slug, active: true },
    include: { seller: { select: { username: true } } },
  });
  if (!product) return null;
  // Yagona aloqa username'i; sozlanmagan bo'lsa, eski sotuvchi username'i
  const contact = (await getContactUsername(db)) ?? product.seller.username;
  return { ...product, contact };
}

// Bo'lib to'lash shartlari: yoqilgan telefonlar uchun bitta (admin panelda o'zgartiriladi)
export async function getInstallments() {
  "use cache";
  cacheTag("products");
  cacheLife("hours");
  return getInstallmentTerms(db);
}

export async function getRelatedProducts(brand: string, excludeId: string) {
  "use cache";
  cacheTag("products");
  cacheLife("hours");
  return db.product.findMany({
    where: { active: true, brand, id: { not: excludeId } },
    select: cardSelect,
    orderBy: [{ stock: "desc" }, { createdAt: "desc" }],
    take: 4,
  });
}
