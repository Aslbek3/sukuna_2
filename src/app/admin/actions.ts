"use server";

import { revalidateTag } from "next/cache";
import { db } from "@/lib/db";
import { verifyAdmin } from "@/lib/admin-auth";
import { deleteChannelPosts, markChannelPost } from "@/lib/channel";

// Har amal initData'ni qaytadan tekshiradi: kalit yo'q yoki admin emas bo'lsa hech narsa bajarilmaydi.
const CHANNEL_KEY = "channelPosting";

export type AdminData = {
  stats: { active: number; sold: number; hidden: number; sellers: number; perSeller: { name: string; active: number; sold: number }[] };
  channelOn: boolean;
  phones: { id: string; name: string; price: number; stock: number; active: boolean; seller: string }[];
  sellers: { id: string; name: string; username: string; active: boolean; postToChannel: boolean; phones: number; placeholder: boolean }[];
};

export async function checkAdmin(initData: string) {
  return verifyAdmin(initData);
}

export async function loadAdmin(initData: string, q: string): Promise<AdminData | null> {
  if (!verifyAdmin(initData)) return null;
  const term = q.trim().slice(0, 60);
  const [members, phones, channel] = await Promise.all([
    db.member.findMany({ orderBy: { createdAt: "asc" }, include: { products: { select: { stock: true, active: true } } } }),
    db.product.findMany({
      where: term
        ? { OR: [{ name: { contains: term, mode: "insensitive" } }, { brand: { contains: term, mode: "insensitive" } }] }
        : {},
      orderBy: { createdAt: "desc" },
      take: 60,
      select: { id: true, name: true, price: true, stock: true, active: true, seller: { select: { name: true, username: true } } },
    }),
    db.setting.findUnique({ where: { key: CHANNEL_KEY } }),
  ]);
  const all = members.flatMap((m) => m.products);
  const sellers = members.filter((m) => m.role === "SELLER" || m.products.length > 0);
  return {
    stats: {
      active: all.filter((p) => p.active && p.stock > 0).length,
      sold: all.filter((p) => p.active && p.stock === 0).length,
      hidden: all.filter((p) => !p.active).length,
      sellers: sellers.filter((m) => m.active).length,
      perSeller: sellers.map((m) => ({
        name: m.name || (m.username ? `@${m.username}` : String(m.telegramId)),
        active: m.products.filter((p) => p.active && p.stock > 0).length,
        sold: m.products.filter((p) => p.active && p.stock === 0).length,
      })),
    },
    channelOn: channel?.value !== "off",
    phones: phones.map((p) => ({
      id: p.id,
      name: p.name,
      price: p.price,
      stock: p.stock,
      active: p.active,
      seller: p.seller.name || (p.seller.username ? `@${p.seller.username}` : "—"),
    })),
    sellers: sellers.map((m) => ({
      id: String(m.telegramId),
      name: m.name ?? "",
      username: m.username ?? "",
      active: m.active,
      postToChannel: m.postToChannel,
      phones: m.products.length,
      placeholder: m.telegramId < BigInt(0),
    })),
  };
}

const refresh = () => revalidateTag("products", { expire: 0 });

export async function setSold(initData: string, id: string, sold: boolean) {
  if (!verifyAdmin(initData)) return false;
  const p = await db.product.update({
    where: { id },
    data: { stock: sold ? 0 : 1 },
    include: { seller: { select: { name: true, username: true } } },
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

export async function deletePhone(initData: string, id: string) {
  if (!verifyAdmin(initData)) return false;
  const p = await db.product.findUnique({ where: { id } });
  if (!p) return false;
  await deleteChannelPosts(p);
  await db.product.delete({ where: { id } });
  refresh();
  return true;
}

export async function updateSeller(
  initData: string,
  id: string,
  patch: { active?: boolean; postToChannel?: boolean; name?: string; username?: string },
) {
  if (!verifyAdmin(initData) || !/^-?\d+$/.test(id)) return false;
  const data: { active?: boolean; postToChannel?: boolean; name?: string | null; username?: string | null } = {};
  if (typeof patch.active === "boolean") data.active = patch.active;
  if (typeof patch.postToChannel === "boolean") data.postToChannel = patch.postToChannel;
  if (patch.name !== undefined) data.name = patch.name.trim().slice(0, 60) || null;
  if (patch.username !== undefined) {
    const u = patch.username.trim().replace(/^@/, "").replace(/^https?:\/\/t\.me\//i, "");
    if (u && !/^[A-Za-z][A-Za-z0-9_]{4,31}$/.test(u)) return false;
    data.username = u || null;
  }
  await db.member.update({ where: { telegramId: BigInt(id) }, data });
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
