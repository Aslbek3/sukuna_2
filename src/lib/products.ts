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

export const PAGE_SIZE = 24;

// Bitta sahifa. Mavjud bo'lmagan sahifa so'ralsa (masalan telefonlar kamaygan), oxirgisi qaytadi
export async function getProducts(filters: ProductFilters = {}, requestedPage = 1) {
  "use cache";
  cacheTag("products");
  cacheLife("hours");

  // id: narxi yoki sanasi bir xil telefonlar sahifalar orasida takrorlanmasin va tushib qolmasin
  const orderBy: Prisma.ProductOrderByWithRelationInput[] =
    filters.sort === "cheap"
      ? [{ price: "asc" }, { id: "desc" }]
      : filters.sort === "expensive"
        ? [{ price: "desc" }, { id: "desc" }]
        : [{ stock: "desc" }, { createdAt: "desc" }, { id: "desc" }];

  const where = baseWhere(filters);
  const total = await db.product.count({ where });
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(Math.max(1, requestedPage), pages);
  const products = await db.product.findMany({
    where,
    orderBy,
    select: cardSelect,
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
  });
  return { products, total, page, pages };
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
