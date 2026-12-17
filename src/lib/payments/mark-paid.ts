import "server-only";
import { db } from "../db";
import type { Prisma } from "@/generated/prisma/client";

type Tx = Prisma.TransactionClient;

// Buyurtmani to'langan deb belgilaydi. Mahsulot qoldig'i buyurtma berilganda kamaytirilgan.
export async function markOrderPaid(orderId: string, tx: Tx = db) {
  await tx.order.update({
    where: { id: orderId },
    data: { paymentStatus: "PAID", paidAt: new Date(), status: "CONFIRMED" },
  });
}

export async function markOrderPaymentCancelled(orderId: string, tx: Tx = db) {
  await tx.order.update({ where: { id: orderId }, data: { paymentStatus: "CANCELLED" } });
}
