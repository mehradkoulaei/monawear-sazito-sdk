import type { Order } from "@sazito/client-sdk";

// The orders SDK normalizes these fields when supplied, but leaves them out of its public Order type.
type Person = { firstName?: string; lastName?: string };
type Method = { code?: string; titleFa?: string; title?: string };
type Payment = { status?: string; amount?: number; paymentType?: Method };
type ReceiptOrder = Order & {
  createdAt?: string;
  user?: Person;
  paymentStatus?: string;
  paymentType?: Method;
  payment?: Payment;
  payments?: Payment[];
  invoice: Order["invoice"] & { shippingAddress?: Person };
};

const methodNames: Record<string, string> = {
  snapppayment: "اسنپ‌پی",
  torobpaypayment: "ترب‌پی",
  digipaypayment: "دیجی‌پی",
  zarinpalpayment: "زرین‌پال",
  paymentinplace: "پرداخت در محل",
  cardtocardpayment: "کارت‌به‌کارت",
  freepayment: "بدون نیاز به پرداخت",
};

const statusNames: Record<string, string> = {
  PAID: "پرداخت‌شده",
  PENDING: "در انتظار پرداخت",
  PROCESSING: "در حال بررسی",
  FAILED: "ناموفق",
  CANCELLED: "لغوشده",
  REFUNDED: "بازپرداخت‌شده",
};

function personName(person?: Person) {
  return [person?.firstName, person?.lastName].filter(Boolean).join(" ").trim();
}

export function getReceiptData(order: ReceiptOrder, expectedId: string, identifier: string) {
  const invoice = order.invoice;
  if (
    String(order.id) !== expectedId || !order.orderNumber ||
    (order.orderIdentifier && order.orderIdentifier !== identifier) ||
    !invoice?.invoiceItems?.length
  ) return null;

  const payments = Array.isArray(order.payments) ? order.payments : [];
  const payment = order.payment
    ?? payments.find((entry) => typeof entry?.status === "string" && entry.status.toUpperCase() === "PAID")
    ?? payments.at(-1);
  const method = payment?.paymentType ?? order.paymentType;
  const paymentStatus = order.paymentStatus ?? payment?.status;
  const status = typeof paymentStatus === "string" ? paymentStatus.toUpperCase() : "";
  const date = order.createdAt ? new Date(order.createdAt) : null;

  return {
    orderNumber: order.orderNumber,
    customer: personName(order.user) || personName(invoice.shippingAddress),
    date: date && Number.isFinite(date.getTime())
      ? new Intl.DateTimeFormat("fa-IR", {
          timeZone: "Asia/Tehran",
          dateStyle: "medium",
          timeStyle: "short",
        }).format(date)
      : "",
    items: invoice.invoiceItems,
    subtotal: invoice.netTotal,
    discount: invoice.discountTotal,
    shipping: invoice.shippingTotal,
    tax: invoice.vat,
    credit: invoice.creditTotal,
    total: invoice.finalTotal,
    paid: status === "PAID" ? payment?.amount ?? invoice.finalTotal : undefined,
    paymentMethod: method?.titleFa || methodNames[method?.code ?? ""] || method?.title,
    paymentStatus: statusNames[status],
  };
}

export type ReceiptData = NonNullable<ReturnType<typeof getReceiptData>>;
