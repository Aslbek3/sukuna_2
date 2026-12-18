export function formatPrice(value: number) {
  return new Intl.NumberFormat("ru-RU").format(value).replace(/\u00a0/g, " ");
}

export const conditionLabels = {
  NEW: "Yangi",
  USED: "Ishlatilgan",
} as const;
