import { auth } from "@/auth";
import { db } from "@/lib/db";

const MAX_BYTES = 3 * 1024 * 1024;
const ALLOWED = ["image/jpeg", "image/png", "image/webp", "image/avif"];

export async function POST(req: Request) {
  const session = await auth();
  const user = session?.user?.id ? await db.user.findUnique({ where: { id: session.user.id } }) : null;
  if (user?.role !== "ADMIN") return Response.json({ error: "Ruxsat yo'q" }, { status: 403 });

  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return Response.json({ error: "Fayl topilmadi" }, { status: 400 });
  if (!ALLOWED.includes(file.type)) return Response.json({ error: "Faqat JPG, PNG, WebP rasm" }, { status: 400 });
  if (file.size > MAX_BYTES) return Response.json({ error: "Rasm 3 MB dan katta" }, { status: 400 });

  const image = await db.image.create({
    data: { mimeType: file.type, data: Buffer.from(await file.arrayBuffer()) },
  });
  return Response.json({ url: `/api/images/${image.id}` });
}
