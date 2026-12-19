import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "./db";
import type { Prisma } from "@/generated/prisma/client";

export type ProductFilters = {
  q?: string;
  brand?: string;
  sort?: "new" | "cheap" | "expensive";
  condition?: "NEW" | "USED";
  shopId?: string;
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
  shop: { select: { name: true } },
} satisfies Prisma.ProductSelect;

export type ProductCard = Prisma.ProductGetPayload<{ select: typeof cardSelect }>;

// Faqat faol do'konlarning faol telefonlari ko'rinadi
function baseWhere(filters: ProductFilters): Prisma.ProductWhereInput {
  const where: Prisma.ProductWhereInput = { active: true, shop: { active: true } };
  if (filters.shopId) where.shopId = filters.shopId;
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

export async function getProducts(filters: ProductFilters = {}) {
  "use cache";
  cacheTag("products");
  cacheLife("hours");

  const orderBy: Prisma.ProductOrderByWithRelationInput[] =
    filters.sort === "cheap"
      ? [{ price: "asc" }]
      : filters.sort === "expensive"
        ? [{ price: "desc" }]
        : [{ stock: "desc" }, { createdAt: "desc" }];

  return db.product.findMany({ where: baseWhere(filters), orderBy, select: cardSelect, take: 120 });
}

export async function getBrands(shopId?: string) {
  "use cache";
  cacheTag("products");
  cacheLife("hours");
  const rows = await db.product.groupBy({
    by: ["brand"],
    where: baseWhere({ shopId }),
    _count: { _all: true },
    orderBy: { brand: "asc" },
  });
  return rows.map((r) => ({ brand: r.brand, count: r._count._all }));
}

export async function getProductBySlug(slug: string) {
  "use cache";
  cacheTag("products", `product:${slug}`);
  cacheLife("hours");
  return db.product.findFirst({
    where: { slug, active: true, shop: { active: true } },
    include: { shop: { select: { id: true, slug: true, name: true, telegramUsername: true } } },
  });
}

export async function getRelatedProducts(shopId: string, excludeId: string) {
  "use cache";
  cacheTag("products");
  cacheLife("hours");
  return db.product.findMany({
    where: { active: true, shopId, id: { not: excludeId } },
    select: cardSelect,
    orderBy: [{ stock: "desc" }, { createdAt: "desc" }],
    take: 4,
  });
}

// ---------- Do'konlar ----------

export async function getShops() {
  "use cache";
  cacheTag("products");
  cacheLife("hours");
  const shops = await db.shop.findMany({
    where: { active: true },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      slug: true,
      name: true,
      description: true,
      _count: { select: { products: { where: { active: true, stock: { gt: 0 } } } } },
    },
  });
  return shops.map((s) => ({ ...s, count: s._count.products }));
}

export async function getShopBySlug(slug: string) {
  "use cache";
  cacheTag("products");
  cacheLife("hours");
  return db.shop.findFirst({
    where: { slug, active: true },
    select: { id: true, slug: true, name: true, description: true, telegramUsername: true },
  });
}
