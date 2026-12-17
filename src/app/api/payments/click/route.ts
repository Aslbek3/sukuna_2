// Click SHOP API. Click kabinetida Prepare URL va Complete URL sifatida
// https://<sayt>/api/payments/click manzilini ko'rsating (ikkalasi uchun bitta).
import { createHash } from "node:crypto";
import { db } from "@/lib/db";
import { clickConfig, clickEnabled } from "@/lib/payments/config";
import { markOrderPaid, markOrderPaymentCancelled } from "@/lib/payments/mark-paid";

const md5 = (s: string) => createHash("md5").update(s).digest("hex");

export async function POST(req: Request) {
  const form = await req.formData();
  const p = (k: string) => String(form.get(k) ?? "");

  const clickTransId = p("click_trans_id");
  const orderId = p("merchant_trans_id");
  const action = p("action");
  const amount = p("amount");
  const prepareId = p("merchant_prepare_id");

  const reply = (error: number, error_note: string, extra: Record<string, unknown> = {}) =>
    Response.json({ click_trans_id: clickTransId, merchant_trans_id: orderId, error, error_note, ...extra });

  if (!clickEnabled()) return reply(-8, "Click o'chirilgan");

  const signSource =
    action === "1"
      ? `${clickTransId}${p("service_id")}${clickConfig.secretKey}${orderId}${prepareId}${amount}${action}${p("sign_time")}`
      : `${clickTransId}${p("service_id")}${clickConfig.secretKey}${orderId}${amount}${action}${p("sign_time")}`;
  if (md5(signSource) !== p("sign_string")) return reply(-1, "SIGN CHECK FAILED");
  if (action !== "0" && action !== "1") return reply(-3, "Action not found");

  const order = await db.order.findUnique({ where: { id: orderId } });
  if (!order || order.paymentMethod !== "CLICK") return reply(-5, "Order does not exist");
  if (Math.abs(Number(amount) - order.total) > 0.01) return reply(-2, "Incorrect parameter amount");
  if (order.paymentStatus === "PAID") return reply(-4, "Already paid");
  if (order.status === "CANCELLED") return reply(-9, "Transaction cancelled");

  if (action === "0") {
    const tx = await db.paymentTransaction.upsert({
      where: { provider_externalId: { provider: "CLICK", externalId: clickTransId } },
      update: {},
      create: {
        provider: "CLICK",
        externalId: clickTransId,
        orderId: order.id,
        amount: order.total,
        state: 1,
        createTime: BigInt(Date.now()),
      },
    });
    return reply(0, "Success", { merchant_prepare_id: tx.id });
  }

  // action === "1" (Complete)
  const tx = await db.paymentTransaction.findUnique({ where: { id: prepareId } });
  if (!tx || tx.externalId !== clickTransId || tx.orderId !== order.id) {
    return reply(-6, "Transaction does not exist");
  }
  if (tx.state === -1) return reply(-9, "Transaction cancelled");

  if (Number(p("error")) < 0) {
    await db.$transaction(async (t) => {
      await t.paymentTransaction.update({ where: { id: tx.id }, data: { state: -1, cancelTime: BigInt(Date.now()) } });
      await markOrderPaymentCancelled(order.id, t);
    });
    return reply(-9, "Transaction cancelled");
  }

  await db.$transaction(async (t) => {
    await t.paymentTransaction.update({ where: { id: tx.id }, data: { state: 2, performTime: BigInt(Date.now()) } });
    await markOrderPaid(order.id, t);
  });
  return reply(0, "Success", { merchant_confirm_id: tx.id });
}
