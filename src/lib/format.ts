export function formatPrice(value: number) {
  return new Intl.NumberFormat("ru-RU").format(value).replace(/\u00a0/g, " ");
}

export function formatDate(date: Date | string) {
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Tashkent",
  });
}

export const orderStatusLabels = {
  NEW: "Yangi",
  CONFIRMED: "Tasdiqlandi",
  SHIPPED: "Yo'lda",
  DELIVERED: "Yetkazildi",
  CANCELLED: "Bekor qilindi",
} as const;

export const paymentMethodLabels = {
  CASH: "Naqd (qabul qilganda)",
  CLICK: "Click",
  PAYME: "Payme",
} as const;

export const paymentStatusLabels = {
  PENDING: "To'lanmagan",
  PAID: "To'langan",
  CANCELLED: "Bekor qilingan",
} as const;

export const conditionLabels = {
  NEW: "Yangi",
  USED: "Ishlatilgan",
} as const;
