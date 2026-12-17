"use client";

import { useActionState, useState } from "react";
import { saveProduct, type ProductFormState } from "@/app/actions/admin";
import { ProductImage } from "@/components/product-image";
import type { Product } from "@/generated/prisma/browser";

// Rasmni yuklashdan oldin brauzerda kichraytiradi (eng uzun tomoni 1600 px, WebP)
async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Rasmni o'qib bo'lmadi"))), "image/webp", 0.85),
  );
}

export function ProductForm({ product }: { product?: Product }) {
  const [state, action, pending] = useActionState<ProductFormState, FormData>(saveProduct, null);
  const [images, setImages] = useState<string[]>(product?.images ?? []);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setUploading(true);
    setUploadError(null);
    try {
      for (const file of Array.from(files)) {
        const body = new FormData();
        body.set("file", new File([await shrink(file)], "photo.webp", { type: "image/webp" }));
        const res = await fetch("/api/admin/images", { method: "POST", body });
        const json = (await res.json()) as { url?: string; error?: string };
        if (!res.ok || !json.url) throw new Error(json.error ?? "Yuklanmadi");
        setImages((prev) => [...prev, json.url!]);
      }
    } catch (e) {
      setUploadError(e instanceof Error ? e.message : "Rasm yuklanmadi");
    } finally {
      setUploading(false);
    }
  }

  const move = (i: number, dir: -1 | 1) =>
    setImages((prev) => {
      const next = [...prev];
      const j = i + dir;
      if (j < 0 || j >= next.length) return prev;
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  return (
    <form action={action} className="mt-6 grid gap-8 lg:grid-cols-[1fr_340px]">
      {product && <input type="hidden" name="id" value={product.id} />}
      {images.map((src) => (
        <input key={src} type="hidden" name="images" value={src} />
      ))}

      <div className="space-y-6">
        <Group title="Asosiy">
          <F label="Nomi" name="name" defaultValue={product?.name} placeholder="iPhone 15 Pro" required wide />
          <F label="Brend" name="brand" defaultValue={product?.brand} placeholder="Apple" required list="brands" />
          <label className="block">
            <span className="text-sm font-semibold">Holati</span>
            <select name="condition" defaultValue={product?.condition ?? "NEW"} className={inputCls}>
              <option value="NEW">Yangi</option>
              <option value="USED">Ishlatilgan</option>
            </select>
          </label>
          <F label="Narx (so'm)" name="price" defaultValue={product?.price} inputMode="numeric" required />
          <F label="Eski narx (chegirma uchun)" name="oldPrice" defaultValue={product?.oldPrice ?? ""} inputMode="numeric" />
          <F label="Omborda (dona)" name="stock" type="number" min={0} defaultValue={product?.stock ?? 1} required />
        </Group>

        <Group title="Xususiyatlar">
          <F label="Xotira" name="storage" defaultValue={product?.storage ?? ""} placeholder="256 GB" />
          <F label="Operativ xotira" name="ram" defaultValue={product?.ram ?? ""} placeholder="8 GB" />
          <F label="Rang" name="color" defaultValue={product?.color ?? ""} placeholder="Qora" />
          <F label="Ekran" name="screen" defaultValue={product?.screen ?? ""} placeholder='6.1" OLED' />
          <F label="Kamera" name="camera" defaultValue={product?.camera ?? ""} placeholder="48 + 12 MP" />
          <F label="Batareya" name="battery" defaultValue={product?.battery ?? ""} placeholder="3349 mAh" />
          <F label="Protsessor" name="processor" defaultValue={product?.processor ?? ""} placeholder="A16 Bionic" wide />
        </Group>

        <label className="block">
          <span className="text-sm font-semibold">Tavsif</span>
          <textarea
            name="description"
            rows={5}
            defaultValue={product?.description}
            placeholder="Holati, kafolat, qutisida nimalar bor…"
            className={inputCls}
          />
        </label>
        <datalist id="brands">
          {["Apple", "Samsung", "Xiaomi", "Google", "Honor", "Huawei", "Realme", "Tecno", "Vivo", "OnePlus"].map((b) => (
            <option key={b} value={b} />
          ))}
        </datalist>
      </div>

      <div className="space-y-6">
        <div>
          <p className="text-sm font-semibold">Rasmlar</p>
          <p className="text-xs text-ink-soft">Birinchi rasm katalogda ko&apos;rinadi.</p>
          <ul className="mt-3 grid grid-cols-3 gap-2">
            {images.map((src, i) => (
              <li key={src} className="relative">
                <ProductImage src={src} alt={`${i + 1}-rasm`} className="aspect-square w-full rounded-xl bg-porcelain p-1" />
                <div className="mt-1 flex justify-between text-xs">
                  <button type="button" onClick={() => move(i, -1)} aria-label="Chapga" className="px-1">‹</button>
                  <button type="button" onClick={() => setImages((p) => p.filter((x) => x !== src))} className="text-danger">
                    O&apos;chirish
                  </button>
                  <button type="button" onClick={() => move(i, 1)} aria-label="O'ngga" className="px-1">›</button>
                </div>
              </li>
            ))}
          </ul>
          <label className="mt-3 flex cursor-pointer items-center justify-center rounded-2xl border-2 border-dashed border-line py-6 text-sm font-semibold text-ink-soft hover:border-cobalt hover:text-cobalt">
            {uploading ? "Yuklanmoqda…" : "Rasm yuklash"}
            <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => upload(e.target.files)} disabled={uploading} />
          </label>
          {uploadError && <p className="mt-2 text-sm text-danger">{uploadError}</p>}
        </div>

        <div className="space-y-3 rounded-2xl bg-porcelain p-4">
          <Check name="active" label="Saytda ko'rsatish" defaultChecked={product?.active ?? true} />
          <Check name="featured" label="Bosh sahifa bannerida" defaultChecked={product?.featured ?? false} />
        </div>

        {state?.error && <p role="alert" className="rounded-xl bg-danger/10 p-3 text-sm font-medium text-danger">{state.error}</p>}
        <button
          disabled={pending || uploading}
          className="w-full rounded-2xl bg-cobalt py-3.5 font-semibold text-white hover:bg-cobalt-deep disabled:opacity-60"
        >
          {pending ? "Saqlanmoqda…" : product ? "O'zgarishlarni saqlash" : "Telefonni qo'shish"}
        </button>
      </div>
    </form>
  );
}

const inputCls = "mt-1.5 w-full rounded-xl border border-line bg-white px-4 py-3 focus:border-cobalt focus:outline-none";

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset>
      <legend className="font-display text-base font-bold">{title}</legend>
      <div className="mt-3 grid gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

function F({ label, wide, ...rest }: { label: string; wide?: boolean } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className={`block ${wide ? "sm:col-span-2" : ""}`}>
      <span className="text-sm font-semibold">{label}</span>
      <input {...rest} className={inputCls} />
    </label>
  );
}

function Check({ name, label, defaultChecked }: { name: string; label: string; defaultChecked: boolean }) {
  return (
    <label className="flex items-center gap-3 text-sm font-semibold">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="h-5 w-5 accent-cobalt" />
      {label}
    </label>
  );
}
