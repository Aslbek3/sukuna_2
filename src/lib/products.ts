import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "./db";
import { getContactUsername } from "./contact";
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
