import { ContactButton } from "./contact-button";

export function SiteFooter() {
  const telegram = process.env.NEXT_PUBLIC_TELEGRAM_URL;
  const phone = process.env.NEXT_PUBLIC_SHOP_PHONE;
  return (
    <footer className="mt-20 border-t border-line bg-white">
      <div className="mx-auto grid max-w-6xl gap-6 px-4 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-10 text-sm text-ink-soft sm:grid-cols-3">
        <div>
          <p className="font-display text-sm font-bold text-ink">Phone Bazaar</p>
          <p className="mt-2 max-w-xs">Yangi va ishlatilgan telefonlar. Har bir telefon sotuvdan oldin tekshiriladi.</p>
        </div>
        <div>
          <p className="font-semibold text-ink">Bog&apos;lanish</p>
          <div className="mt-3">
            <ContactButton variant="header" label="Admin bilan bog'lanish" className="[&>span]:inline" />
          </div>
          {phone && <p className="mt-2"><a href={`tel:${phone}`} className="hover:text-ink">{phone}</a></p>}
          {telegram && (
            <p className="mt-2">
              <a href={telegram} className="inline-block py-2 hover:text-ink" target="_blank" rel="noreferrer">Telegram kanalimiz</a>
            </p>
          )}
        </div>
        <div>
          <p className="font-semibold text-ink">Buyurtma</p>
          <p className="mt-2">Telefonni tanlang va adminga Telegramda yozing. Narx, yetkazib berish va to&apos;lovni u bilan kelishasiz.</p>
        </div>
      </div>
    </footer>
  );
}
