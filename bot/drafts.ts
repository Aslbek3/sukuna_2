// Botda boshlangan e'lonlar. Tez ishlashi uchun xotirada, bot qayta ishga tushganda yo'qolmasligi uchun bazada ham turadi.
import type { Prisma, PrismaClient } from "../src/generated/prisma/client";

export type Step = "photos" | "name" | "brand" | "price" | "storage" | "color" | "condition" | "description" | "installment" | "confirm";
export const ORDER: Step[] = ["photos", "name", "brand", "price", "storage", "color", "condition", "description", "installment", "confirm"];

export type Draft = {
  step: Step;
  editing: boolean; // bitta maydonni tahrirlayapti: javobdan keyin tasdiqlashga qaytadi
  photos: string[]; // Telegram file_id
  name?: string;
  brand?: string;
  price?: number;
  storage?: string | null;
  color?: string | null;
  condition?: "NEW" | "USED";
  description?: string | null;
  installment?: boolean;
  photoTimer?: ReturnType<typeof setTimeout>;
  publishing?: boolean;
  productId: string; // telefonning bazadagi id'si, e'lon boshlanganda tanlanadi: qayta urinish ikkinchi telefon yaratmaydi
};

// Restartdan keyin tiklangan e'lon va uzilib qolgan ish (bo'lsa)
export type Restored = { uid: number; draft: Draft; interrupted: "publishing" | "photos" | null };

const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // bir haftadan eski chala e'lon tiklanmaydi

export class DraftStore {
  private drafts = new Map<number, Draft>();
  private saved = new Map<number, string>(); // bazadagi oxirgi nusxa: o'zgarmagan bo'lsa, qayta yozilmaydi
  private queue = new Map<number, Promise<void>>(); // bitta odamning yozuvlari tartib bilan boradi

  constructor(private db: Pick<PrismaClient, "botDraft">) {}

  get(uid: number) {
    return this.drafts.get(uid);
  }

  set(uid: number, d: Draft) {
    this.drafts.set(uid, d);
  }

  delete(uid: number) {
    this.drafts.delete(uid);
  }

  // Hozirgi holatni bazaga yozadi. Baza xatosi suhbatni to'xtatmaydi: e'lon xotirada qoladi.
  save(uid: number): Promise<void> {
    const d = this.drafts.get(uid);
    let json: string | undefined;
    if (d) {
      const { photoTimer, ...rest } = d;
      json = JSON.stringify({ ...rest, photosPending: !!photoTimer });
    }
    const task = (this.queue.get(uid) ?? Promise.resolve()).then(async () => {
      if (this.saved.get(uid) === json) return;
      const telegramId = BigInt(uid);
      try {
        if (json === undefined) {
          await this.db.botDraft.deleteMany({ where: { telegramId } });
          this.saved.delete(uid);
        } else {
          const data = JSON.parse(json) as Prisma.InputJsonObject;
          await this.db.botDraft.upsert({ where: { telegramId }, update: { data }, create: { telegramId, data } });
          this.saved.set(uid, json);
        }
      } catch (e) {
        console.error("Chala e'lonni saqlab bo'lmadi:", e instanceof Error ? e.message : e);
      }
    });
    this.queue.set(uid, task);
    void task.then(() => {
      if (this.queue.get(uid) === task) this.queue.delete(uid);
    });
    return task;
  }

  // Boshlangan yozuvlar tugashini kutadi (bot to'xtashidan oldin)
  async flush() {
    await Promise.all(this.queue.values());
  }

  async load(allowed: ReadonlySet<number>): Promise<Restored[]> {
    await this.db.botDraft.deleteMany({ where: { updatedAt: { lt: new Date(Date.now() - MAX_AGE_MS) } } });
    const restored: Restored[] = [];
    for (const row of await this.db.botDraft.findMany()) {
      const uid = Number(row.telegramId);
      const { photosPending, publishing, ...draft } = row.data as unknown as Draft & { photosPending?: boolean };
      if (!allowed.has(uid) || !ORDER.includes(draft.step) || !Array.isArray(draft.photos)) continue;
      this.drafts.set(uid, draft);
      this.saved.set(uid, JSON.stringify(row.data));
      restored.push({ uid, draft, interrupted: publishing ? "publishing" : photosPending ? "photos" : null });
    }
    return restored;
  }
}
