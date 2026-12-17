"use client";

import { useActionState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { placeOrder, type OrderState } from "@/app/actions/orders";
import { cart, cartTotal, useCart } from "@/components/cart-store";
import { formatPrice } from "@/lib/format";

type Props = {
  defaults: { name: string; phone: string };
  methods: { click: boolean; payme: boolean };
};

export function CheckoutForm({ defaults, methods }: Props) {
  const items = useCart();
  const router = useRouter();
  const [state, action, pending] = useActionState<OrderState, FormData>(placeOrder, null);

  useEffect(() => {
    if (state?.orderId) {
      cart.clear();
      router.push(`/orders/${state.orderId}`);
    }
  }, [state, router]);

  if (items.length === 0 && !state?.orderId) {
    return (
      <div className="mt-8 rounded-3xl bg-porcelain p-10 text-center">
        <p className="font-semibold">Savat bo&apos;sh, buyurtma berish uchun telefon tanlang.</p>
        <Link href="/#katalog" className="mt-4 inline-block font-semibold text-cobalt underline">Katalogga o&apos;tish</Link>
      </div>
    );
  }

  const fe = state?.fieldErrors ?? {};

  return (
    <form action={action} className="mt-8 grid gap-8 md:grid-cols-[1fr_320px]">
      <input type="hidden" name="items" value={JSON.stringify(items.map((i) => ({ id: i.id, quantity: i.quantity })))} />
      <div className="space-y-5">
        <Field label="Ismingiz" name="customerName" defaultValue={defaults.name} error={fe.customerName} autoComplete="name" />
        <Field label="Telefon raqamingiz" name="phone" defaultValue={defaults.phone} error={fe.phone} placeholder="+998 90 123 45 67" type="tel" autoComplete="tel" />
        <Field label="Yetkazib berish manzili" name="address" error={fe.address} placeholder="Shahar, tuman, ko'cha, uy" autoComplete="street-address" />
        <Field label="Izoh (ixtiyoriy)" name="note" placeholder="Qo'ng'iroq qilish uchun qulay vaqt va h.k." textarea />

        <fieldset>
          <legend className="text-sm font-semibold">To&apos;lov usuli</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            <Method value="CASH" label="Naqd" hint="Qabul qilganda" defaultChecked />
            {methods.click && <Method value="CLICK" label="Click" hint="Karta orqali" />}
            {methods.payme && <Method value="PAYME" label="Payme" hint="Karta orqali" />}
          </div>
          {!methods.click && !methods.payme && (
            <p className="mt-2 text-sm text-ink-soft">Click va Payme orqali onlayn to&apos;lov tez orada qo&apos;shiladi.</p>
          )}
        </fieldset>
      </div>

      <aside className="h-fit rounded-3xl bg-porcelain p-6">
        <ul className="space-y-2 text-sm">
          {items.map((i) => (
            <li key={i.id} className="flex justify-between gap-3">
              <span>{i.name} × {i.quantity}</span>
              <span className="shrink-0 font-semibold">{formatPrice(i.price * i.quantity)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-4 border-t border-line pt-4">
          <p className="text-sm text-ink-soft">Jami</p>
          <p className="font-display text-2xl font-bold">{formatPrice(cartTotal(items))} so&apos;m</p>
        </div>
        {state?.error && <p className="mt-4 rounded-xl bg-white p-3 text-sm font-medium text-danger" role="alert">{state.error}</p>}
        <button
          disabled={pending}
          className="mt-5 w-full rounded-2xl bg-cobalt py-3.5 font-semibold text-white hover:bg-cobalt-deep disabled:opacity-60"
        >
          {pending ? "Yuborilmoqda…" : "Buyurtmani tasdiqlash"}
        </button>
        <p className="mt-3 text-xs text-ink-soft">Buyurtmadan so&apos;ng operator siz bilan bog&apos;lanib, yetkazib berish vaqtini kelishadi.</p>
      </aside>
    </form>
  );
}

function Field({
  label, name, error, textarea, ...rest
}: { label: string; name: string; error?: string; textarea?: boolean } & React.InputHTMLAttributes<HTMLInputElement>) {
  const cls = `mt-1.5 w-full rounded-xl border bg-white px-4 py-3 focus:border-cobalt focus:outline-none ${error ? "border-danger" : "border-line"}`;
  return (
    <label className="block">
      <span className="text-sm font-semibold">{label}</span>
      {textarea ? (
        <textarea name={name} rows={3} className={cls} placeholder={rest.placeholder} />
      ) : (
        <input name={name} className={cls} aria-invalid={Boolean(error)} {...rest} />
      )}
      {error && <span className="mt-1 block text-sm text-danger">{error}</span>}
    </label>
  );
}

function Method({ value, label, hint, defaultChecked }: { value: string; label: string; hint: string; defaultChecked?: boolean }) {
  return (
    <label className="flex cursor-pointer flex-col rounded-2xl border-2 border-line bg-white p-4 has-[:checked]:border-cobalt">
      <input type="radio" name="paymentMethod" value={value} defaultChecked={defaultChecked} className="sr-only" />
      <span className="font-semibold">{label}</span>
      <span className="text-sm text-ink-soft">{hint}</span>
    </label>
  );
}
