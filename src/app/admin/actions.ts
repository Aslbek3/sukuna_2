"use server";

import { revalidateTag } from "next/cache";
import { db } from "@/lib/db";
import { verifyAdmin } from "@/lib/admin-auth";
import { CONTACT_KEY, getContactUsername } from "@/lib/contact";
import { checkTerms, getInstallmentTerms, INSTALLMENTS_KEY, type InstallmentTerm } from "@/lib/installments";
import { deleteChannelPosts, markChannelPost } from "@/lib/channel";
import { getSalesStats, recordSale, type SalesStats } from "@/lib/sales";

// Har amal initData'ni qaytadan tekshiradi: kalit yo'q yoki admin emas bo'lsa hech narsa bajarilmaydi.
const CHANNEL_KEY = "channelPosting";

export type AdminData = {
  stats: { active: number; sold: number; hidden: number };
  sales: SalesStats;
  channelOn: boolean;
  contact: string;
  installments: InstallmentTerm[];
  phones: { id: string; name: string; price: number; stock: number; active: boolean; installment: boolean }[];
};

export async function checkAdmin(initData: string) {
  return verifyAdmin(initData);
}

export async function loadAdmin(initData: string, q: string): Promise<AdminData | null> {
  if (!verifyAdmin(initData)) return null;
  const term = q.trim().slice(0, 60);
  const [counts, phones, channel, contact, installments, sales] = await Promise.all([
    db.product.findMany({ select: { stock: true, active: true } }),
    db.product.findMany({
      where: term
        ? { OR: [{ name: { contains: term, mode: "insensitive" } }, { brand: { contains: term, mode: "insensitive" } }] }
        : {},
      orderBy: { createdAt: "desc" },
      take: 60,
      select: { id: true, name: true, price: true, stock: true, active: true, installment: true },
    }),
    db.setting.findUnique({ where: { key: CHANNEL_KEY } }),
    getContactUsername(db),
    getInstallmentTerms(db),
    getSalesStats(db),
  ]);
  return {
    stats: {
      active: counts.filter((p) => p.active && p.stock > 0).length,
      sold: counts.filter((p) => p.active && p.stock === 0).length,
      hidden: counts.filter((p) => !p.active).length,
    },
    sales,
    channelOn: channel?.value !== "off",
    contact: contact ?? "",
    installments,
    phones,
  };
}

const refresh = () => revalidateTag("products", { expire: 0 });

export async function setSold(initData: string, id: string, sold: boolean) {
  if (!verifyAdmin(initData)) return false;
  const p = await db.$transaction(async (tx) => {
    const updated = await tx.product.update({
      where: { id },
      data: { stock: sold ? 0 : 1 },
      include: { seller: { select: { username: true } } },
    });
    await recordSale(tx, updated, sold);
    return updated;
  });
  await markChannelPost(p, sold);
  refresh();
  return true;
}

export async function setHidden(initData: string, id: string, hidden: boolean) {
  if (!verifyAdmin(initData)) return false;
  await db.product.update({ where: { id }, data: { active: !hidden } });
  refresh();
  return true;
}

export async function setInstallment(initData: string, id: string, on: boolean) {
  if (!verifyAdmin(initData)) return false;
  await db.product.update({ where: { id }, data: { installment: on } });
  refresh();
  return true;
}

export async function deletePhone(initData: string, id: string) {
  if (!verifyAdmin(initData)) return false;
  const p = await db.product.findUnique({ where: { id } });
  if (!p) return false;
  await deleteChannelPosts(p);
  await db.product.delete({ where: { id } });
  refresh();
  return true;
}

// Yagona aloqa username'i ("Sotuvchiga yozish" shu odamga ochiladi)
export async function setContact(initData: string, username: string) {
  if (!verifyAdmin(initData)) return false;
  const u = username.trim().replace(/^@/, "").replace(/^https?:\/\/t\.me\//i, "");
  if (!/^[A-Za-z0-9_]{5,32}$/.test(u)) return false;
  await db.setting.upsert({ where: { key: CONTACT_KEY }, update: { value: u }, create: { key: CONTACT_KEY, value: u } });
  refresh();
  return true;
}

// Bo'lib to'lash shartlari: bo'sh ro'yxat hisoblagichni yashiradi
export async function setInstallments(initData: string, raw: InstallmentTerm[]) {
  if (!verifyAdmin(initData)) return false;
  const terms = checkTerms(raw);
  if (!terms) return false;
  const value = JSON.stringify(terms);
  await db.setting.upsert({ where: { key: INSTALLMENTS_KEY }, update: { value }, create: { key: INSTALLMENTS_KEY, value } });
  refresh();
  return true;
}

export async function setChannel(initData: string, on: boolean) {
  if (!verifyAdmin(initData)) return false;
  await db.setting.upsert({
    where: { key: CHANNEL_KEY },
    update: { value: on ? "on" : "off" },
    create: { key: CHANNEL_KEY, value: on ? "on" : "off" },
  });
  return true;
}
