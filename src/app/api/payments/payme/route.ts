// Payme Merchant API (JSON-RPC). Payme kabinetida "endpoint" sifatida
// https://<sayt>/api/payments/payme manzilini ko'rsating.
import { timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";
import { paymeConfig, paymeEnabled } from "@/lib/payments/config";
import { markOrderPaid, markOrderPaymentCancelled } from "@/lib/payments/mark-paid";

const TIMEOUT_MS = 12 * 60 * 60 * 1000;

type RpcRequest = { id?: number | string; method?: string; params?: Record<string, unknown> };

class RpcError extends Error {
  constructor(
    public code: number,
    public uz: string,
    public data?: string,
  ) {
    super(uz);
  }
}

function msg(uz: string) {
  return { uz, ru: uz, en: uz };
}

function authorized(req: Request) {
  const header = req.headers.get("authorization") ?? "";
  if (!header.startsWith("Basic ")) return false;
  const expected = Buffer.from(`Paycom:${paymeConfig.key}`);
  const given = Buffer.from(Buffer.from(header.slice(6), "base64").toString());
  return expected.length === given.length && timingSafeEqual(expected, given);
}

async function findOrder(params: Record<string, unknown>) {
  const account = (params.account ?? {}) as Record<string, unknown>;
  const orderId = String(account.order_id ?? "");
  const order = orderId ? await db.order.findUnique({ where: { id: orderId } }) : null;
  if (!order) throw new RpcError(-31050, "Buyurtma topilmadi", "order_id");
  return order;
}

function checkAmount(order: { total: number }, params: Record<string, unknown>) {
  if (Number(params.amount) !== order.total * 100) {
    throw new RpcError(-31001, "Summa noto'g'ri");
  }
}

function txView(t: {
  id: string;
  state: number;
  reason: number | null;
  createTime: bigint;
  performTime: bigint | null;
  cancelTime: bigint | null;
}) {
  return {
    transaction: t.id,
    state: t.state,
    reason: t.reason,
    create_time: Number(t.createTime),
    perform_time: Number(t.performTime ?? 0),
    cancel_time: Number(t.cancelTime ?? 0),
  };
}

async function handle(method: string, params: Record<string, unknown>) {
  switch (method) {
    case "CheckPerformTransaction": {
      const order = await findOrder(params);
      checkAmount(order, params);
      if (order.paymentMethod !== "PAYME" || order.paymentStatus !== "PENDING" || order.status === "CANCELLED") {
        throw new RpcError(-31051, "Bu buyurtmani to'lab bo'lmaydi", "order_id");
      }
      return { allow: true };
    }

    case "CreateTransaction": {
      const externalId = String(params.id);
      const existing = await db.paymentTransaction.findUnique({
        where: { provider_externalId: { provider: "PAYME", externalId } },
      });
      if (existing) {
        if (existing.state !== 1) throw new RpcError(-31008, "Tranzaksiya holati noto'g'ri");
        if (Date.now() - Number(existing.createTime) > TIMEOUT_MS) {
          await db.paymentTransaction.update({
            where: { id: existing.id },
            data: { state: -1, reason: 4, cancelTime: BigInt(Date.now()) },
          });
          throw new RpcError(-31008, "Tranzaksiya muddati o'tgan");
        }
        return { create_time: Number(existing.createTime), transaction: existing.id, state: existing.state };
      }
      const order = await findOrder(params);
      checkAmount(order, params);
      if (order.paymentMethod !== "PAYME" || order.paymentStatus !== "PENDING" || order.status === "CANCELLED") {
        throw new RpcError(-31051, "Bu buyurtmani to'lab bo'lmaydi", "order_id");
      }
      const pending = await db.paymentTransaction.findFirst({
        where: { orderId: order.id, provider: "PAYME", state: 1 },
      });
      if (pending) throw new RpcError(-31051, "Buyurtma uchun boshqa to'lov kutilmoqda", "order_id");
      const tx = await db.paymentTransaction.create({
        data: {
          provider: "PAYME",
          externalId,
          orderId: order.id,
          amount: order.total,
          state: 1,
          createTime: BigInt(Number(params.time) || Date.now()),
        },
      });
      return { create_time: Number(tx.createTime), transaction: tx.id, state: 1 };
    }

    case "PerformTransaction": {
      const tx = await db.paymentTransaction.findUnique({
        where: { provider_externalId: { provider: "PAYME", externalId: String(params.id) } },
      });
      if (!tx) throw new RpcError(-31003, "Tranzaksiya topilmadi");
      if (tx.state === 2) return { transaction: tx.id, perform_time: Number(tx.performTime), state: 2 };
      if (tx.state !== 1) throw new RpcError(-31008, "Tranzaksiya bekor qilingan");
      if (Date.now() - Number(tx.createTime) > TIMEOUT_MS) {
        await db.paymentTransaction.update({
          where: { id: tx.id },
          data: { state: -1, reason: 4, cancelTime: BigInt(Date.now()) },
        });
        throw new RpcError(-31008, "Tranzaksiya muddati o'tgan");
      }
      const performTime = BigInt(Date.now());
      await db.$transaction(async (t) => {
        await t.paymentTransaction.update({ where: { id: tx.id }, data: { state: 2, performTime } });
        await markOrderPaid(tx.orderId, t);
      });
      return { transaction: tx.id, perform_time: Number(performTime), state: 2 };
    }

    case "CancelTransaction": {
      const tx = await db.paymentTransaction.findUnique({
        where: { provider_externalId: { provider: "PAYME", externalId: String(params.id) } },
      });
      if (!tx) throw new RpcError(-31003, "Tranzaksiya topilmadi");
      if (tx.state < 0) return { transaction: tx.id, cancel_time: Number(tx.cancelTime), state: tx.state };
      const newState = tx.state === 2 ? -2 : -1;
      const cancelTime = BigInt(Date.now());
      await db.$transaction(async (t) => {
        await t.paymentTransaction.update({
          where: { id: tx.id },
          data: { state: newState, reason: Number(params.reason) || null, cancelTime },
        });
        await markOrderPaymentCancelled(tx.orderId, t);
      });
      return { transaction: tx.id, cancel_time: Number(cancelTime), state: newState };
    }

    case "CheckTransaction": {
      const tx = await db.paymentTransaction.findUnique({
        where: { provider_externalId: { provider: "PAYME", externalId: String(params.id) } },
      });
      if (!tx) throw new RpcError(-31003, "Tranzaksiya topilmadi");
      return txView(tx);
    }

    case "GetStatement": {
      const from = BigInt(Number(params.from) || 0);
      const to = BigInt(Number(params.to) || Date.now());
      const list = await db.paymentTransaction.findMany({
        where: { provider: "PAYME", createTime: { gte: from, lte: to } },
        orderBy: { createTime: "asc" },
      });
      return {
        transactions: list.map((t) => ({
          id: t.externalId,
          time: Number(t.createTime),
          amount: t.amount * 100,
          account: { order_id: t.orderId },
          ...txView(t),
        })),
      };
    }

    default:
      throw new RpcError(-32601, "Metod topilmadi");
  }
}

export async function POST(req: Request) {
  let body: RpcRequest = {};
  try {
    body = (await req.json()) as RpcRequest;
  } catch {
    return Response.json({ id: null, error: { code: -32700, message: msg("JSON xato") } });
  }
  if (!paymeEnabled() || !authorized(req)) {
    return Response.json({ id: body.id ?? null, error: { code: -32504, message: msg("Ruxsat yo'q") } });
  }
  try {
    const result = await handle(String(body.method), body.params ?? {});
    return Response.json({ id: body.id ?? null, result });
  } catch (e) {
    if (e instanceof RpcError) {
      return Response.json({
        id: body.id ?? null,
        error: { code: e.code, message: msg(e.uz), data: e.data },
      });
    }
    console.error("Payme xatosi", e);
    return Response.json({ id: body.id ?? null, error: { code: -32400, message: msg("Tizim xatosi") } });
  }
}
