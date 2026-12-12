"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Check,
  Copy,
  Clock,
  XCircle,
  Package,
  RotateCcw,
  Printer,
} from "lucide-react";
import type { Order, PaymentAction } from "@sazito/client-sdk";
import { Button } from "@/components/ui/button";
import { useCart } from "@/components/cart/cart-provider";
import { sazitoFetch } from "@/lib/api/client";
import { toFaDigits } from "@/lib/utils";
import { getReceiptData, type ReceiptData } from "./receipt-data";
import { ReceiptPrinter } from "./receipt-printer";

type ReceiptLookup = { status: "loading" | "unavailable" } | { status: "ready"; receipt: ReceiptData };

export function PaymentResult() {
  const params = useSearchParams();
  return <PaymentResultContent key={params.toString()} params={params} />;
}

function PaymentResultContent({ params }: { params: URLSearchParams }) {
  const { refresh } = useCart();
  const [status, setStatus] = React.useState(params.get("status") ?? "error");
  const [orderNo, setOrderNo] = React.useState(params.get("order") ?? "");
  const [orderId, setOrderId] = React.useState(params.get("id") ?? "");
  const [identifier, setIdentifier] = React.useState(params.get("identifier") ?? "");
  const [message, setMessage] = React.useState(params.get("message") ?? "");
  const [lookup, setLookup] = React.useState<ReceiptLookup>({ status: "loading" });
  const [attempt, setAttempt] = React.useState(0);
  const [copied, setCopied] = React.useState(false);

  // Poll status while pending
  React.useEffect(() => {
    if (status !== "pending") return;
    const controller = new AbortController();
    let timer: number;
    const started = Date.now();
    const tick = async () => {
      if (controller.signal.aborted) return;
      if (Date.now() - started > 5 * 60 * 1000) {
        setStatus("failed");
        setMessage("زمان بررسی پرداخت به پایان رسید. وضعیت سفارش را از حساب کاربری بررسی کنید.");
        return;
      }
      const r = await sazitoFetch<PaymentAction>("payments/status", { signal: controller.signal });
      if (controller.signal.aborted) return;
      if (r.data?.action === "show_order") {
        setStatus("success");
        if (r.data.order) {
          setOrderNo(String(r.data.order.orderNumber));
          setOrderId(String(r.data.order.id));
          setIdentifier(r.data.order.orderIdentifier);
        }
        return;
      }
      if (r.data && r.data.action !== "pending") {
        setStatus("failed");
        setMessage(("message" in r.data && r.data.message) || "پرداخت ناموفق بود.");
        return;
      }
      timer = window.setTimeout(tick, 5000);
    };
    timer = window.setTimeout(tick, 3000);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [status]);

  const refreshCart = React.useEffectEvent(refresh);
  React.useEffect(() => {
    if (status === "success") refreshCart();
  }, [status]);

  React.useEffect(() => {
    if (status !== "success" || !orderId || !identifier) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      controller.abort();
      setLookup({ status: "unavailable" });
    }, 12000);
    sazitoFetch<Order>("orders/get", {
      query: { orderId, orderIdentifier: identifier },
      signal: controller.signal,
    }).then(({ data }) => {
      window.clearTimeout(timer);
      if (controller.signal.aborted) return;
      const receipt = data && getReceiptData(data, orderId, identifier);
      setLookup(receipt ? { status: "ready", receipt } : { status: "unavailable" });
    });
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [status, orderId, identifier, attempt]);

  React.useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const isSuccess = status === "success";
  const isPending = status === "pending";

  if (isPending) {
    return (
      <div className="mx-auto max-w-lg py-12">
        <div className="rounded-2xl border border-border bg-card p-8 text-center sm:p-10">
          <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-muted text-foreground">
            <Clock className="h-6 w-6 motion-safe:animate-spin text-burgundy" strokeWidth={1.75} />
          </div>
          <h1 className="text-xl font-semibold text-foreground">
            در حال دریافت تأییدیه پرداخت
          </h1>
          <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
            ارتباط با درگاه بانکی در حال پردازش است. لطفاً پنجره را نبندید.
          </p>
          {orderNo && (
            <div className="mt-6 inline-flex items-center gap-2 rounded-lg border border-border bg-muted/30 px-3.5 py-1.5 text-xs text-muted-foreground font-mono">
              <span>سفارش</span>
              <span className="font-semibold text-foreground">#{orderNo}</span>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (!isSuccess) {
    return (
      <div className="mx-auto max-w-lg py-12">
        <div className="rounded-2xl border border-border bg-card p-8 text-center sm:p-10">
          <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
            <XCircle className="h-6 w-6" strokeWidth={1.75} />
          </div>
          <h1 className="text-xl font-semibold text-foreground">
            تراکنش ناموفق بود
          </h1>
          <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
            {message || "پرداخت توسط بانک تکمیل نشد یا ارتباط با درگاه قطع شد."}
          </p>
          <div className="mt-8 flex flex-col-reverse justify-center gap-2.5 sm:flex-row">
            <Button asChild variant="outline" className="h-11 rounded-xl px-6 text-sm">
              <Link href="/cart">بازگشت به سبد خرید</Link>
            </Button>
            <Button asChild className="h-11 rounded-xl bg-burgundy px-6 text-sm text-white hover:bg-burgundy/90">
              <Link href="/checkout">
                <RotateCcw className="ml-2 h-4 w-4" strokeWidth={1.75} />
                تلاش مجدد
              </Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const hasCredentials = Boolean(orderId && identifier);
  const unavailable = !hasCredentials || lookup.status === "unavailable";
  const receipt = lookup.status === "ready" ? lookup.receipt : null;
  const displayOrder = receipt?.orderNumber ?? orderNo;
  const trackingPath = hasCredentials
    ? `/order-tracking?id=${encodeURIComponent(orderId)}&identifier=${encodeURIComponent(identifier)}`
    : "/order-tracking";

  const actions = (
    <div className="flex flex-wrap justify-center gap-2">
      <Button asChild variant="outline" className="h-11 rounded-full">
        <Link href={trackingPath} prefetch={false}>
          <Package size={17} aria-hidden="true" />
          پیگیری سفارش
        </Link>
      </Button>
      <Button asChild variant="ghost" className="h-11 rounded-full">
        <Link href="/">بازگشت به فروشگاه</Link>
      </Button>
    </div>
  );

  return (
    <div className="mx-auto max-w-xl">
      <ReceiptPrinter key={orderId} orderId={orderId} receipt={receipt} unavailable={unavailable}>
        <h1 className="text-xl font-semibold text-foreground sm:text-2xl">سفارش شما با موفقیت ثبت شد</h1>
        <div className="mt-2 flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <span>شماره سفارش <bdi className="font-semibold">{toFaDigits(displayOrder)}</bdi></span>
          <button
            type="button"
            aria-label={copied ? "شماره سفارش کپی شد" : "کپی شماره سفارش"}
            className="grid size-10 place-items-center rounded-full hover:bg-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-burgundy"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(String(displayOrder));
                setCopied(true);
              } catch { /* The order number remains selectable. */ }
            }}
          >
            {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
          </button>
        </div>
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          <Button type="button" className="h-11 rounded-full bg-burgundy text-white hover:bg-burgundy/90" onClick={() => window.print()}>
            <Printer size={17} aria-hidden="true" />
            چاپ رسید
          </Button>
          {actions}
        </div>
      </ReceiptPrinter>

      {unavailable && (
        <div className="mx-auto mt-6 max-w-md space-y-4 text-center">
          <h1 className="text-xl font-semibold">دریافت رسید سفارش</h1>
          <p role="status" className="text-sm leading-7 text-muted-foreground">
            {hasCredentials
              ? "جزئیات رسید دریافت نشد. دوباره تلاش کنید یا وضعیت را از بخش پیگیری سفارش ببینید."
              : "شناسهٔ لازم برای نمایش رسید در دسترس نیست. می‌توانید وضعیت را از بخش پیگیری سفارش ببینید."}
          </p>
          {displayOrder && <p className="text-sm">شماره سفارش <bdi>{toFaDigits(displayOrder)}</bdi></p>}
          {hasCredentials && (
            <Button
              type="button"
              className="h-11 rounded-full bg-burgundy text-white hover:bg-burgundy/90"
              onClick={() => {
                setLookup({ status: "loading" });
                setAttempt((value) => value + 1);
              }}
            >
              تلاش دوباره برای دریافت رسید
            </Button>
          )}
          {actions}
        </div>
      )}
    </div>
  );
}
