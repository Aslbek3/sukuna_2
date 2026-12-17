"use server";

import { z } from "zod";
import { updateTag } from "next/cache";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { normalizePhone } from "@/lib/phone";
import { clickEnabled, paymeEnabled } from "@/lib/payments/config";

const schema = z.object({
  customerName: z.string().trim().min(2, "Ismingizni yozing"),
  phone: z.string().trim(),
  address: z.string().trim().min(5, "Manzilni to'liqroq yozing"),
  note: z.string().trim().max(500).optional(),
  paymentMethod: z.enum(["CASH", "CLICK", "PAYME"]),
  items: z
    .array(z.object({ id: z.string(), quantity: z.number().int().min(1).max(20) }))
    .min(1, "Savat bo'sh"),
});

export type OrderState = { error?: string; fieldErrors?: Record<string, string>; orderId?: string } | null;

export async function placeOrder(_prev: OrderState, formData: FormData): Promise<OrderState> {
  let items: unknown = [];
  try {
    items = JSON.parse(String(formData.get("items") ?? "[]"));
  } catch {
    return { error: "Savatni o'qib bo'lmadi. Sahifani yangilang." };
  }
  const parsed = schema.safeParse({
    customerName: formData.get("customerName"),
    phone: formData.get("phone"),
    address: formData.get("address"),
    note: formData.get("note") || undefined,
    paymentMethod: formData.get("paymentMethod"),
    items,
  });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
    return { fieldErrors };
  }
  const data = parsed.data;
  const phone = normalizePhone(data.phone);
  if (!phone) return { fieldErrors: { phone: "Raqamni +998 90 123 45 67 ko'rinishida yozing" } };
  if (data.paymentMethod === "CLICK" && !clickEnabled()) return { error: "Click hozircha ulanmagan." };
  if (data.paymentMethod === "PAYME" && !paymeEnabled()) return { error: "Payme hozircha ulanmagan." };

  const session = await auth();

  try {
    const order = await db.$transaction(async (tx) => {
      const products = await tx.product.findMany({
        where: { id: { in: data.items.map((i) => i.id) }, active: true },
      });
      const lines = data.items.map((item) => {
        const p = products.find((x) => x.id === item.id);
        if (!p) throw new Error("Savatdagi telefonlardan biri sotuvdan olingan.");
        if (p.stock < item.quantity) throw new Error(`${p.name}: omborda faqat ${p.stock} dona qoldi.`);
        return { product: p, quantity: item.quantity };
      });
      for (const l of lines) {
        const res = await tx.product.updateMany({
          where: { id: l.product.id, stock: { gte: l.quantity } },
          data: { stock: { decrement: l.quantity } },
        });
        if (res.count === 0) throw new Error(`${l.product.name}: omborda yetarli emas.`);
      }
      return tx.order.create({
        data: {
          userId: session?.user?.id ?? null,
          customerName: data.customerName,
          phone,
          address: data.address,
          note: data.note,
          paymentMethod: data.paymentMethod,
          total: lines.reduce((s, l) => s + l.product.price * l.quantity, 0),
          items: {
            create: lines.map((l) => ({
              productId: l.product.id,
              name: [l.product.name, l.product.storage, l.product.color].filter(Boolean).join(", "),
              price: l.product.price,
              quantity: l.quantity,
            })),
          },
        },
      });
    });
    updateTag("products");
    return { orderId: order.id };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Buyurtma saqlanmadi. Qayta urinib ko'ring." };
  }
}
