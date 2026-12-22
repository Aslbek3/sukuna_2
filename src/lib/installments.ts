// Bo'lib to'lash hisoblagichi: shartlar Setting jadvalida (admin panelda o'zgartiriladi).
// Hisoblagich faqat bo'lib to'lash yoqilgan telefonda (Product.installment) va shart kiritilgan bo'lsa ko'rinadi.
export const INSTALLMENTS_KEY = "installmentTerms";

export const MAX_TERMS = 6;
export const MAX_MONTHS = 60;
export const MAX_PERCENT = 200;

// percent: butun muddat uchun ustama, boshlang'ich to'lovdan keyin qolgan summaga qo'shiladi
export type InstallmentTerm = { months: number; percent: number };

// Noto'g'ri yoki takror qiymat bo'lsa null. To'g'ri bo'lsa, muddat bo'yicha tartiblangan ro'yxat
export function checkTerms(raw: unknown): InstallmentTerm[] | null {
  if (!Array.isArray(raw) || raw.length > MAX_TERMS) return null;
  const terms: InstallmentTerm[] = [];
  for (const item of raw as Partial<InstallmentTerm>[]) {
    const { months, percent } = item ?? {};
    if (typeof months !== "number" || !Number.isInteger(months) || months < 1 || months > MAX_MONTHS) return null;
    if (typeof percent !== "number" || !Number.isFinite(percent) || percent < 0 || percent > MAX_PERCENT) return null;
    if (terms.some((t) => t.months === months)) return null;
    terms.push({ months, percent });
  }
  return terms.sort((a, b) => a.months - b.months);
}

type SettingReader = {
  setting: { findUnique(args: { where: { key: string } }): Promise<{ value: string } | null> };
};

export async function getInstallmentTerms(db: SettingReader): Promise<InstallmentTerm[]> {
  const row = await db.setting.findUnique({ where: { key: INSTALLMENTS_KEY } });
  if (!row) return [];
  try {
    return checkTerms(JSON.parse(row.value)) ?? [];
  } catch {
    return [];
  }
}

// Oylik to'lov 1 000 so'mgacha yuqoriga yaxlitlanadi, farqi oxirgi oyda kamayadi: jami summa aniq chiqadi
export function calcInstallment(price: number, down: number, { months, percent }: InstallmentTerm) {
  const rest = price - down;
  const markup = Math.round((rest * percent) / 100);
  const debt = rest + markup;
  const rounded = Math.ceil(debt / months / 1000) * 1000;
  // Juda kichik summada yaxlitlash oxirgi oyga hech narsa qoldirmasligi mumkin
  const monthly = debt - rounded * (months - 1) > 0 ? rounded : Math.floor(debt / months);
  return { monthly, last: debt - monthly * (months - 1), markup, total: price + markup };
}
