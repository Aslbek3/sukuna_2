// To'lov tizimlari kalitlari .env orqali beriladi. Kalit bo'lmasa, usul saytda ko'rinmaydi.

export const paymeConfig = {
  merchantId: process.env.PAYME_MERCHANT_ID ?? "",
  key: process.env.PAYME_KEY ?? "",
  testMode: process.env.PAYME_TEST_MODE === "true",
};

export const clickConfig = {
  merchantId: process.env.CLICK_MERCHANT_ID ?? "",
  serviceId: process.env.CLICK_SERVICE_ID ?? "",
  secretKey: process.env.CLICK_SECRET_KEY ?? "",
};

export function paymeEnabled() {
  return Boolean(paymeConfig.merchantId && paymeConfig.key);
}

export function clickEnabled() {
  return Boolean(clickConfig.merchantId && clickConfig.serviceId && clickConfig.secretKey);
}

export function siteUrl() {
  return (process.env.AUTH_URL || process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
}

export function paymeCheckoutUrl(orderId: string, amountSom: number) {
  const params = `m=${paymeConfig.merchantId};ac.order_id=${orderId};a=${amountSom * 100};c=${siteUrl()}/orders/${orderId}`;
  const base = paymeConfig.testMode ? "https://test.paycom.uz" : "https://checkout.paycom.uz";
  return `${base}/${Buffer.from(params).toString("base64")}`;
}

export function clickCheckoutUrl(orderId: string, amountSom: number) {
  const q = new URLSearchParams({
    service_id: clickConfig.serviceId,
    merchant_id: clickConfig.merchantId,
    amount: amountSom.toFixed(2),
    transaction_param: orderId,
    return_url: `${siteUrl()}/orders/${orderId}`,
  });
  return `https://my.click.uz/services/pay?${q.toString()}`;
}
