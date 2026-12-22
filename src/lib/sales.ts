// Sotuvlar tarixi: bot va admin panel "Sotildi" / "Yana sotuvda" bosilganda yozadi, statistika shundan olinadi
import type { Prisma } from "../generated/prisma/client";
import { rankModels, type ModelCount } from "./models";

const TOP = 10;
export const RECENT_DAYS = 30;

type Period = { total: number; top: ModelCount[] };
export type SalesStats = { recent: Period; all: Period };

export async function recordSale(
  db: Pick<Prisma.TransactionClient, "sale">,
  product: { id: string; name: string; brand: string },
  sold: boolean,
) {
  if (!sold) {
    await db.sale.deleteMany({ where: { productId: product.id } });
    return;
  }
  // Tugma ikki marta bosilsa, sotuv bitta bo'lib, birinchi vaqti bilan qoladi
  await db.sale.upsert({
    where: { productId: product.id },
    update: {},
    create: { productId: product.id, name: product.name, brand: product.brand },
  });
}

export async function getSalesStats(db: Pick<Prisma.TransactionClient, "sale">): Promise<SalesStats> {
  const sales = await db.sale.findMany({
    orderBy: { soldAt: "desc" },
    select: { name: true, brand: true, soldAt: true },
  });
  const since = Date.now() - RECENT_DAYS * 24 * 60 * 60 * 1000;
  const recent = sales.filter((s) => s.soldAt.getTime() >= since);
  return {
    recent: { total: recent.length, top: rankModels(recent, TOP) },
    all: { total: sales.length, top: rankModels(sales, TOP) },
  };
}
