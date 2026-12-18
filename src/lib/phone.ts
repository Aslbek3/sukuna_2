// O'zbekiston telefon raqamini +998XXXXXXXXX ko'rinishiga keltiradi.
export function normalizePhone(input: string): string | null {
  const digits = input.replace(/\D/g, "");
  let local = digits;
  if (local.startsWith("998")) local = local.slice(3);
  if (local.length !== 9) return null;
  return `+998${local}`;
}

export function formatPhone(phone: string) {
  const m = phone.match(/^\+998(\d{2})(\d{3})(\d{2})(\d{2})$/);
  if (!m) return phone;
  return `+998 ${m[1]} ${m[2]} ${m[3]} ${m[4]}`;
}
