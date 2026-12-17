import { orderStatusLabels, paymentStatusLabels } from "@/lib/format";

const statusColors: Record<string, string> = {
  NEW: "bg-saffron/25 text-ink",
  CONFIRMED: "bg-cobalt/10 text-cobalt",
  SHIPPED: "bg-cobalt/10 text-cobalt",
  DELIVERED: "bg-turquoise/15 text-turquoise",
  CANCELLED: "bg-danger/10 text-danger",
};

export function OrderStatusBadge({ status }: { status: keyof typeof orderStatusLabels }) {
  return <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusColors[status]}`}>{orderStatusLabels[status]}</span>;
}

export function PaymentBadge({ status }: { status: keyof typeof paymentStatusLabels }) {
  const cls = status === "PAID" ? "bg-turquoise/15 text-turquoise" : status === "CANCELLED" ? "bg-danger/10 text-danger" : "bg-porcelain text-ink-soft";
  return <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${cls}`}>{paymentStatusLabels[status]}</span>;
}
