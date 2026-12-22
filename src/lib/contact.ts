// Xaridor "Sotuvchiga yozish" bosganda ochiladigan yagona Telegram username (Setting jadvalida).
// Bo'sh bo'lsa, telefon egasining (Member) username'i ishlatiladi: eski ma'lumotlar buzilmaydi.
export const CONTACT_KEY = "contactUsername";

type SettingReader = {
  setting: { findUnique(args: { where: { key: string } }): Promise<{ value: string } | null> };
};

export async function getContactUsername(db: SettingReader): Promise<string | null> {
  const row = await db.setting.findUnique({ where: { key: CONTACT_KEY } });
  const v = row?.value?.trim().replace(/^@/, "");
  return v ? v : null;
}
