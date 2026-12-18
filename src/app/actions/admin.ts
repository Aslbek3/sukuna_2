"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { slugify } from "@/lib/slug";

const optional = z
  .string()
  .trim()
  .transform((v) => v || null);

const productSchema = z.object({
  name: z.string().trim().min(2, "Nomini yozing"),
  brand: z.string().trim().min(1, "Brendni yozing"),
  price: z.coerce.number().int("Narx butun son bo'lsin").positive("Narxni yozing"),
  oldPrice: z
    .string()
    .trim()
    .transform((v) => (v ? Number(v.replace(/\s/g, "")) : null))
    .refine((v) => v === null || (Number.isInteger(v) && v > 0), "Eski narx noto'g'ri"),
  stock: z.coerce.number().int().min(0, "Soni manfiy bo'lmasin"),
  condition: z.enum(["NEW", "USED"]),
  storage: optional,
  ram: optional,
  color: optional,
  screen: optional,
  camera: optional,
  battery: optional,
  processor: optional,
  description: z.string().trim().max(5000),
  images: z.array(z.string().min(1)).max(10),
  featured: z.boolean(),
  active: z.boolean(),
});

export type ProductFormState = { error?: string } | null;

export async function saveProduct(_prev: ProductFormState, formData: FormData): Promise<ProductFormState> {
  await requireAdmin();
  const id = String(formData.get("id") ?? "") || null;
  const parsed = productSchema.safeParse({
    name: formData.get("name"),
    brand: formData.get("brand"),
    price: String(formData.get("price") ?? "").replace(/\s/g, ""),
    oldPrice: String(formData.get("oldPrice") ?? ""),
    stock: formData.get("stock"),
    condition: formData.get("condition"),
    storage: String(formData.get("storage") ?? ""),
    ram: String(formData.get("ram") ?? ""),
    color: String(formData.get("color") ?? ""),
    screen: String(formData.get("screen") ?? ""),
    camera: String(formData.get("camera") ?? ""),
    battery: String(formData.get("battery") ?? ""),
    processor: String(formData.get("processor") ?? ""),
    description: String(formData.get("description") ?? ""),
    images: formData.getAll("images").map(String).filter(Boolean),
    featured: formData.get("featured") === "on",
    active: formData.get("active") === "on",
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const data = parsed.data;

  let slug: string;
  if (id) {
    const existing = await db.product.findUnique({ where: { id } });
    if (!existing) return { error: "Telefon topilmadi" };
    slug = existing.slug;
    await db.product.update({ where: { id }, data });
  } else {
    const base = slugify([data.name, data.storage, data.color].filter(Boolean).join(" ")) || "telefon";
    slug = base;
    for (let n = 2; await db.product.findUnique({ where: { slug } }); n++) slug = `${base}-${n}`;
    await db.product.create({ data: { ...data, slug } });
  }
  updateTag("products");
  redirect("/admin/products");
}

export async function deleteProduct(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id"));
  await db.product.delete({ where: { id } });
  updateTag("products");
  redirect("/admin/products");
}
