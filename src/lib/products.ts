import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "./db";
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

export async function getProducts(filters: ProductFilters = {}) {
  "use cache";
  cacheTag("products");
  cacheLife("hours");

  const where: Prisma.ProductWhereInput = { active: true };
  if (filters.brand) where.brand = { equals: filters.brand, mode: "insensitive" };
  if (filters.condition) where.condition = filters.condition;
  if (filters.q) {
    where.OR = [
      { name: { contains: filters.q, mode: "insensitive" } },
      { brand: { contains: filters.q, mode: "insensitive" } },
    ];
  }
  const orderBy: Prisma.ProductOrderByWithRelationInput[] =
    filters.sort === "cheap"
      ? [{ price: "asc" }]
      : filters.sort === "expensive"
        ? [{ price: "desc" }]
        : [{ stock: "desc" }, { createdAt: "desc" }];

  return db.product.findMany({ where, orderBy, select: cardSelect, take: 120 });
}

export async function getFeaturedProduct() {
  "use cache";
  cacheTag("products");
  cacheLife("hours");
  return db.product.findFirst({
    where: { active: true, featured: true, stock: { gt: 0 } },
    orderBy: { updatedAt: "desc" },
  });
}

export async function getBrands() {
  "use cache";
  cacheTag("products");
  cacheLife("hours");
  const rows = await db.product.groupBy({
    by: ["brand"],
    where: { active: true },
    _count: { _all: true },
    orderBy: { brand: "asc" },
  });
  return rows.map((r) => ({ brand: r.brand, count: r._count._all }));
}

export async function getProductBySlug(slug: string) {
  "use cache";
  cacheTag("products", `product:${slug}`);
  cacheLife("hours");
  return db.product.findFirst({ where: { slug, active: true } });
}

export async function getRelatedProducts(brand: string, excludeId: string) {
  "use cache";
  cacheTag("products");
  cacheLife("hours");
  return db.product.findMany({
    where: { active: true, brand, id: { not: excludeId } },
    select: cardSelect,
    orderBy: { createdAt: "desc" },
    take: 4,
  });
}
