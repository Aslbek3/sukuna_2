import { timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";

// Telegram bot telefon/do'kon o'zgartirganda Mini App keshini yangilash uchun chaqiradi.
// Sarlavha: x-revalidate-secret = .env dagi REVALIDATE_SECRET
function validSecret(given: string | null) {
  const expected = process.env.REVALIDATE_SECRET ?? "";
  if (!given || expected.length < 16) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(req: Request) {
  if (!validSecret(req.headers.get("x-revalidate-secret"))) {
    return Response.json({ error: "Ruxsat yo'q" }, { status: 403 });
  }
  revalidateTag("products", { expire: 0 });
  return Response.json({ ok: true });
}
