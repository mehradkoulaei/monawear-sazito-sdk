"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CreditCard,
  FileText,
  Loader2,
  Lock,
  PackageCheck,
  ShieldCheck,
  Tag,
  Trash2,
  Truck,
  Wallet as WalletIcon,
} from "lucide-react";
import type {
  ApplicableShippingMethods, Cart, GeneralInfo, Invoice, PaymentAction, PaymentMethod, Payment, RegionWithCities, ShippingAddress, User, Wallet,
} from "@sazito/client-sdk";
import { Button } from "@/components/ui/button";
import { siteConfig } from "@/config/site";
import { INSTALLMENT_COUNT } from "@/lib/installments";
import { INSTALLMENT_PROVIDERS, InstallmentProviderMark } from "./installment-provider-mark";
import { PaymentGatewayMark } from "./payment-gateway-mark";
import { Input, Textarea } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { ProductImage } from "@/components/products/product-image";
import { attrValue } from "@/lib/product";
import { AddressForm, type AddressValues } from "./address-form";
import { useCart } from "@/components/cart/cart-provider";
import { errorText, sazitoFetch, type ApiError, type ApiResult } from "@/lib/api/client";
import { cn, formatNumber, formatPrice } from "@/lib/utils";

type Step = "address" | "shipping" | "payment";
type CheckoutStart = { cart: Cart; invoice: Invoice } | { cart: null; invoice: null };
const STEPS: Array<{ id: Step; label: string }> = [{ id: "address", label: "اطلاعات ارسال" }, { id: "shipping", label: "روش ارسال" }, { id: "payment", label: "پرداخت" }];

function formatPaymentTitle(method: PaymentMethod): string {
  const raw = (method.titleFa || method.title || "").trim();
  if (!raw) return "درگاه پرداخت امن";
  // Normalize and fix typo "زرینپال" -> "زرین‌پال" (with Persian half-space \u200C)
  return raw
    .replace(/زرینپال/g, "زرین‌پال")
    .replace(/زرین\s+پال/g, "زرین‌پال");
}

const GATEWAY_ORDER = ["zibalpayment", "snapppayment", "torobpaypayment", "digipaypayment", "zarinpalpayment"];

function gatewayPriority(method: PaymentMethod) {
  const index = GATEWAY_ORDER.indexOf(method.code);
  return index < 0 ? GATEWAY_ORDER.length : index;
}

function PaymentGatewayIcon({ method }: { method: PaymentMethod }) {
  const installmentProvider = INSTALLMENT_PROVIDERS.find((provider) => provider.code === method.code);
  if (installmentProvider) {
    return <InstallmentProviderMark provider={installmentProvider} className="size-11 rounded-xl" />;
  }

  const code = method.code;
  const title = method.titleFa || method.title || "";
  const isZarinpal = code === "zarinpalpayment" || title.includes("زرین");
  const isZibal = code === "zibalpayment" || title.includes("زیبال");

  if (isZarinpal || isZibal) {
    return <PaymentGatewayMark gateway={isZarinpal ? "zarinpal" : "zibal"} />;
  }

  return (
    <span
      className="grid size-11 shrink-0 place-items-center rounded-xl bg-secondary text-muted-foreground"
      aria-hidden="true"
    >
      <CreditCard className="h-5 w-5" />
    </span>
  );
}

export function CheckoutFlow({ loggedIn }: { loggedIn: boolean }) {
  const router = useRouter();
  const { refresh } = useCart();
  const [cart, setCart] = React.useState<Cart | null>();
  const [step, setStep] = React.useState<Step>("address");
  const [invoice, setInvoice] = React.useState<Invoice | null>(null);
  const [regions, setRegions] = React.useState<RegionWithCities[]>([]);
  const [regionsFailed, setRegionsFailed] = React.useState(false);
  const [general, setGeneral] = React.useState<GeneralInfo | null>(null);
  const [generalReady, setGeneralReady] = React.useState(false);
  const [saved, setSaved] = React.useState<ShippingAddress[]>([]);
  const [user, setUser] = React.useState<User | null>(null);
  const [ship, setShip] = React.useState<ApplicableShippingMethods | null>(null);
  const [rates, setRates] = React.useState<Record<string, number>>({});
  const [methods, setMethods] = React.useState<PaymentMethod[]>([]);
  const [payId, setPayId] = React.useState<number | null>(null);
  const [wallet, setWallet] = React.useState<Wallet | null>(null);
  const [coupon, setCoupon] = React.useState("");
  const [note, setNote] = React.useState("");
  const totalInToman = Math.round((invoice?.finalTotal ?? 0) / siteConfig.priceDivisor);
  const installmentAmount = totalInToman > 0
    ? formatPrice((totalInToman * siteConfig.priceDivisor) / INSTALLMENT_COUNT)
    : "";

  React.useEffect(() => {
    try {
      const savedNote = window.localStorage.getItem("monawear_checkout_note_cache");
      if (savedNote) setNote(savedNote);
    } catch {}
  }, []);

  const handleNoteChange = (val: string) => {
    setNote(val);
    try {
      if (val) window.localStorage.setItem("monawear_checkout_note_cache", val);
      else window.localStorage.removeItem("monawear_checkout_note_cache");
    } catch {}
  };
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const [initError, setInitError] = React.useState<ApiError | null>(null);
  const [initAttempt, setInitAttempt] = React.useState(0);
  const [payMessage, setPayMessage] = React.useState("");
  const stepHeading = React.useRef<HTMLHeadingElement>(null);
  const bootstrapRequest = React.useRef<Promise<ApiResult<CheckoutStart>> | null>(null);
  const supportStarted = React.useRef(false);

  const fail = React.useCallback((e: ApiError) => {
    setError(errorText(e));
    return false;
  }, []);

  const loadRegions = React.useCallback(async () => {
    setRegionsFailed(false);
    const result = await sazitoFetch<RegionWithCities[]>("regions/list");
    if (!result.data?.length) {
      setRegionsFailed(true);
      return;
    }
    setRegions(result.data);
    try {
      window.localStorage.setItem("monawear_regions_cache_v1", JSON.stringify(result.data));
    } catch { /* The picker can use the live response without browser storage. */ }
  }, []);

  React.useEffect(() => {
    if (supportStarted.current) return;
    supportStarted.current = true;

    let cached: RegionWithCities[] = [];
    try {
      const stored = JSON.parse(window.localStorage.getItem("monawear_regions_cache_v1") ?? "[]");
      if (Array.isArray(stored)) cached = stored;
    } catch { /* The region list is fetched if the cache is unavailable. */ }
    if (cached.length) setRegions(cached);
    else void loadRegions();

    void sazitoFetch<GeneralInfo>("general/info").then(({ data }) => {
      if (data) setGeneral(data);
      setGeneralReady(true);
    });

    if (loggedIn) {
      void sazitoFetch<ShippingAddress[]>("shipping/addresses/list").then(({ data }) => { if (data) setSaved(data); });
      void sazitoFetch<User>("users/current").then(({ data }) => { if (data) setUser(data); });
      void sazitoFetch<Wallet>("wallet/balance").then(({ data }) => { if (data) setWallet(data); });
    }
  }, [loggedIn, loadRegions]);

  const loadShipping = React.useCallback(async () => {
    const r = await sazitoFetch<ApplicableShippingMethods>("invoices/applicable-shipping-methods");
    if (r.error) return fail(r.error);
    setShip(r.data);
    const chosen: Record<string, number> = {};
    for (const [k, list] of Object.entries(r.data.groupedShippingRates)) if (list[0]) chosen[k] = list[0].id;
    setRates(chosen);
    setStep("shipping");
    return true;
  }, [fail]);

  const attachAddress = async (addr: Pick<ShippingAddress, "id" | "identifier">) => {
    const r = await sazitoFetch<Invoice>("invoices/add-shipping-address", { body: { shippingAddressId: addr.id, shippingAddressIdentifier: addr.identifier } });
    if (r.error) return fail(r.error);
    setInvoice(r.data);
    if (!r.data.needsShipping) return loadPayment();
    return loadShipping();
  };

  const addressReady = !!invoice && generalReady && regions.length > 0;

  const submitAddress = async (v: AddressValues) => {
    if (!addressReady || busy) return;
    setBusy(true); setError("");
    const a = await sazitoFetch<ShippingAddress>("shipping/addresses/create", { body: v });
    if (a.error) { setBusy(false); return fail(a.error); }
    await attachAddress(a.data);
    setBusy(false);
  };

  const groupItemIds = (key: string): Array<string | number> => {
    const ids = invoice?.items.map((i) => String(i.id)) ?? [];
    const parts = key.split(",");
    return parts.every((p) => ids.includes(p)) ? parts : ids;
  };

  const submitShipping = async () => {
    if (!ship) return;
    setBusy(true); setError("");
    const shippings = Object.entries(rates).map(([k, rateId]) => ({ rateId, invoiceItemIds: groupItemIds(k) }));
    const r = await sazitoFetch<Invoice>("invoices/assign-shipping-method", { body: { shippings } });
    if (r.error) { setBusy(false); return fail(r.error); }
    setInvoice(r.data);
    await loadPayment();
    setBusy(false);
  };

  const loadPayment = React.useCallback(async () => {
    const m = await sazitoFetch<PaymentMethod[]>("payments/methods");
    if (m.error) return fail(m.error);
    const list = [...m.data].sort((a, b) => gatewayPriority(a) - gatewayPriority(b) || a.order - b.order);
    setMethods(list);
    setPayId((list.find((x) => x.isDefault) ?? list[0])?.id ?? null);
    setStep("payment");
    return true;
  }, [fail]);

  React.useEffect(() => {
    let active = true;
    bootstrapRequest.current ??= sazitoFetch<CheckoutStart>("checkout/bootstrap", { body: {} });
    void bootstrapRequest.current.then((result) => {
      if (!active) return;
      if (result.error) {
        setInitError(result.error);
        return;
      }
      const { cart, invoice } = result.data;
      setCart(cart);
      setInvoice(invoice);
      const address = invoice?.shippingAddress;
      if (invoice && address?.identifier?.trim() && address.address?.trim()) {
        if (invoice.needsShipping) void loadShipping();
        else void loadPayment();
      }
    });
    return () => { active = false; };
  }, [initAttempt, loadPayment, loadShipping]);

  const applyCoupon = async () => {
    if (!coupon.trim()) return;
    setBusy(true); setError("");
    const r = await sazitoFetch<Invoice>("invoices/add-discount-code", { body: { code: coupon.trim() } });
    setBusy(false);
    if (r.error) return fail(r.error);
    setInvoice(r.data);
  };

  const removeCoupon = async () => {
    setBusy(true); setError("");
    const r = await sazitoFetch<Invoice>("invoices/remove-discount-code", { body: {} });
    setBusy(false);
    if (r.error) return fail(r.error);
    setInvoice(r.data);
    setCoupon("");
    void refresh();
  };

  const toggleCredit = async (on: boolean) => {
    setBusy(true); setError("");
    const r = await sazitoFetch<Invoice>(on ? "invoices/add-credit" : "invoices/remove-credit", { body: {} });
    setBusy(false);
    if (r.error) return fail(r.error);
    setInvoice(r.data);
  };

  // ---- payment ----
  const handleAction = async (a: PaymentAction): Promise<void> => {
    switch (a.action) {
      case "REDIRECT":
        window.location.assign(a.address);
        return;
      case "POST": {
        const f = document.createElement("form");
        f.method = "POST"; f.action = a.address;
        for (const [k, v] of Object.entries(a.payload)) { const i = document.createElement("input"); i.type = "hidden"; i.name = k; i.value = String(v); f.appendChild(i); }
        document.body.appendChild(f); f.submit();
        return;
      }
      case "show_order": {
        refresh();
        const q = new URLSearchParams({ status: "success" });
        if (a.order) { q.set("order", String(a.order.orderNumber)); q.set("id", String(a.order.id)); q.set("identifier", a.order.orderIdentifier); }
        router.push(`/checkout/result?${q}`);
        return;
      }
      case "pending": {
        const q = new URLSearchParams({ status: "pending", order: String(a.order.orderNumber), id: String(a.order.id), identifier: a.order.orderIdentifier });
        router.push(`/checkout/result?${q}`);
        return;
      }
      case "StockViolated":
        setError(a.message || "موجودی یکی از کالاها کافی نیست. سبد خرید را بررسی کنید.");
        return;
      case "show_otp_modal":
      case "UPLOAD":
        setPayMessage("این روش پرداخت به یک مرحله اضافی (کد تأیید یا بارگذاری رسید) نیاز دارد که هنوز در این نسخه پشتیبانی نمی‌شود. روش دیگری انتخاب کنید.");
        return;
      default:
        setError(("message" in a && a.message) || "پرداخت انجام نشد. دوباره تلاش کنید.");
    }
  };

  const pay = async () => {
    if (!payId) return;
    setBusy(true); setError(""); setPayMessage("");
    if (note.trim()) {
      const d = await sazitoFetch<Invoice>("invoices/add-details", { body: { comment: note.trim() } });
      if (d.error) { setBusy(false); return fail(d.error); }
    }
    const created = await sazitoFetch<Payment>("payments/create", { body: { paymentTypeId: payId } });
    if (created.error) { setBusy(false); return fail(created.error); }
    const init = await sazitoFetch<PaymentAction>("payments/initialize", { body: {} });
    if (init.error) { setBusy(false); return fail(init.error); }
    await handleAction(init.data);
    setBusy(false);
  };

  // ---- render ----
  if (cart === null)
    return <div className="py-20 text-center"><p className="mb-4 text-muted-foreground">سبد خرید شما خالی است.</p><Button asChild variant="outline"><Link href="/search">ادامه خرید</Link></Button></div>;

  const idx = STEPS.findIndex((s) => s.id === step);
  const backStep = step === "address" ? null : step === "payment" && invoice?.needsShipping ? "shipping" : "address";
  const backLabel = backStep === "shipping"
    ? "بازگشت به روش ارسال"
    : backStep === "address"
      ? "بازگشت به اطلاعات ارسال"
      : "بازگشت به سبد خرید";

  const goBack = () => {
    if (!backStep || busy) return;
    setError("");
    setPayMessage("");
    setStep(backStep);
    requestAnimationFrame(() => {
      stepHeading.current?.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: "instant" });
    });
  };

  const backContent = <><ArrowRight aria-hidden="true" className="size-4 shrink-0" /><span>{backLabel}</span></>;
  const backClassName = "h-11 gap-1.5 rounded-full border-burgundy/25 text-burgundy hover:bg-burgundy/5 hover:text-burgundy md:h-9";

  const stepHeader = (
    <header className="shipping-page-head">
      <h2 ref={stepHeading} tabIndex={-1}>{step === "payment" ? "انتخاب درگاه پرداخت" : STEPS[idx].label}</h2>
      <span className="ms-auto">مرحلهٔ {formatNumber(idx + 1)} از {formatNumber(STEPS.length)}</span>
      <div className="col-span-full">
        {backStep ? (
          <Button type="button" variant="outline" size="sm" className={backClassName} disabled={busy} onClick={goBack}>
            {backContent}
          </Button>
        ) : (
          <Button asChild variant="outline" size="sm" className={backClassName}><Link href="/cart">{backContent}</Link></Button>
        )}
      </div>
    </header>
  );

  const checkout = general?.settings?.checkout;
  const walletOn = !!general?.settings?.wallet?.enabled && loggedIn && !!wallet?.enabled && (wallet?.balance ?? 0) > 0;
  const creditApplied = (invoice?.creditTotal ?? 0) > 0;
  const appliedCouponCode =
    (invoice?.discountCode && invoice.discountCode.trim()) ||
    invoice?.discountUsages?.find((u) => Boolean(u.discountCode?.code?.trim()))?.discountCode?.code ||
    (invoice && (invoice.couponTotal ?? 0) > 0 ? (coupon.trim() ? coupon.trim().toUpperCase() : "کد تخفیف") : null);

  const hasAppliedCoupon = Boolean(
    invoice &&
      (((invoice.couponTotal ?? 0) > 0) || Boolean(appliedCouponCode))
  );

  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="min-w-0">
        <ol className="checkout-steps mb-8 flex items-center gap-2 text-sm" aria-label="مراحل">
          {STEPS.map((s, i) => (
            <li key={s.id} className="flex min-w-0 items-center gap-2" aria-current={i === idx ? "step" : undefined}>
              <span className={cn("grid h-7 w-7 place-items-center rounded-full border text-xs", i < idx && "border-burgundy bg-burgundy text-white", i === idx && "border-foreground bg-foreground text-background")}>{i < idx ? <Check className="h-4 w-4" /> : formatNumber(i + 1)}</span>
              <span className={cn(i === idx ? "font-semibold" : "text-muted-foreground")}>{s.label}</span>
              {i < STEPS.length - 1 && <span className="mx-2 h-px w-8 bg-border" />}
            </li>
          ))}
        </ol>
        {error && <div role="alert" className="mb-6 border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">{error}</div>}

        {step === "address" ? (
          <section aria-label="اطلاعات ارسال">
            {stepHeader}
            {!loggedIn && <p className="mb-6 text-sm text-muted-foreground">خرید به‌صورت مهمان ممکن است. برای مشاهده سفارش‌ها <Link href="/account?next=/checkout" className="text-burgundy underline">وارد شوید</Link>.</p>}
            {initError ? (
              <div className="mb-5 rounded-xl border border-destructive/30 p-3 text-sm">
                <p role="alert" className="mb-2 text-destructive">{errorText(initError)}</p>
                <Button type="button" variant="outline" onClick={() => {
                  bootstrapRequest.current = null;
                  setInitError(null);
                  setInitAttempt((attempt) => attempt + 1);
                }}>تلاش مجدد</Button>
              </div>
            ) : cart === undefined && (
              <p role="status" className="mb-4 text-sm text-muted-foreground">در حال آماده‌سازی سفارش. می‌توانید اطلاعات ارسال را وارد کنید.</p>
            )}
            {saved.length > 0 && (
              <div className="mb-8 space-y-3">
                <h2 className="font-semibold">آدرس‌های ذخیره‌شده</h2>
                {saved.map((a) => (
                  <button key={a.id} disabled={busy || !invoice} onClick={async () => { setBusy(true); setError(""); await attachAddress(a); setBusy(false); }} className="block w-full border bg-card p-4 text-start hover:border-foreground">
                    <p className="text-sm font-medium">{a.firstName} {a.lastName} — <span dir="ltr">{a.mobilePhone}</span></p>
                    <p className="mt-1 text-sm text-muted-foreground">{a.region?.name}، {a.city?.name}، {a.address}</p>
                  </button>
                ))}
                <h2 className="pt-4 font-semibold">یا آدرس جدید</h2>
              </div>
            )}
            <AddressForm
              regions={regions}
              onRetryRegions={regionsFailed ? loadRegions : undefined}
              emailOptional={checkout?.emailOptional ?? true}
              defaults={{ firstName: user?.firstName, lastName: user?.lastName, mobilePhone: user?.mobilePhone, email: user?.email }}
              busy={busy}
              onSubmit={submitAddress}
            />
          </section>
        ) : !invoice ? (
          <Skeleton className="h-72 w-full" />
        ) : step === "shipping" ? (
          <section aria-label="روش ارسال" className="space-y-6">
            {stepHeader}

            {ship && Object.entries(ship.groupedShippingRates).length === 0 && (
              <div className="rounded-xl border border-dashed border-border/80 p-8 text-center bg-card">
                <Truck className="h-7 w-7 text-muted-foreground/50 mx-auto mb-2" />
                <p className="text-sm font-medium text-foreground">روش ارسالی برای این آدرس یافت نشد</p>
                <p className="text-xs text-muted-foreground mt-1 mb-4">لطفاً نشانی کامل و استان و شهر را بررسی کنید.</p>
                <Button type="button" variant="outline" size="sm" disabled={busy} onClick={goBack}>
                  ویرایش آدرس ارسال
                </Button>
              </div>
            )}

            {ship &&
              Object.entries(ship.groupedShippingRates).map(([key, list]) => (
                <fieldset key={key} className="space-y-3">
                  <legend className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-3">
                    شیوه‌های تحویل سفارش
                  </legend>
                  <div className="grid gap-3">
                    {list.map((r) => {
                      const isSelected = rates[key] === r.id;
                      return (
                        <label
                          key={r.id}
                          className={cn(
                            "group relative flex cursor-pointer items-center justify-between gap-4 rounded-xl border p-4 transition-colors duration-150 select-none",
                            isSelected
                              ? "border-burgundy bg-burgundy/[0.02]"
                              : "border-border/70 bg-card hover:border-border hover:bg-muted/15"
                          )}
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            <div className="relative flex items-center justify-center shrink-0">
                              <input
                                type="radio"
                                name={`g-${key}`}
                                checked={isSelected}
                                onChange={() => setRates({ ...rates, [key]: r.id })}
                                className="sr-only"
                              />
                              <div
                                className={cn(
                                  "grid h-5 w-5 place-items-center rounded-full border transition-colors duration-150",
                                  isSelected
                                    ? "border-burgundy bg-burgundy text-white"
                                    : "border-border bg-background group-hover:border-foreground/40"
                                )}
                              >
                                {isSelected && <div className="h-2 w-2 rounded-full bg-white" />}
                              </div>
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="block text-sm font-semibold text-foreground">
                                  {r.name}
                                </span>
                              </div>
                              <span className="block text-xs text-muted-foreground mt-0.5 line-clamp-1">
                                {r.description || "تحویل به شرکت حمل و نقل همراه با کد پیگیری مرسوله"}
                              </span>
                            </div>
                          </div>

                          <div className="text-end shrink-0">
                            {r.price ? (
                              <strong className="block text-sm font-semibold text-foreground font-tabular-nums">
                                {formatPrice(r.price)}
                              </strong>
                            ) : (r.name && (r.name.includes("رایگان") || r.description?.includes("رایگان"))) ? (
                              <span className="inline-flex items-center rounded-md bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-700">
                                رایگان
                              </span>
                            ) : (
                              <span className="inline-flex items-center rounded-md bg-amber-500/10 px-2.5 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-400/10 dark:text-amber-300">
                                پس کرایه
                              </span>
                            )}
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              ))}

            <div className="flex items-start gap-3 rounded-xl border border-border/70 bg-muted/20 p-4 text-xs text-muted-foreground">
              <PackageCheck className="h-4.5 w-4.5 text-burgundy shrink-0 mt-0.5" />
              <div className="leading-relaxed space-y-0.5">
                <strong className="font-medium text-foreground block">
                  ارسال با بسته‌بندی ۱۰۰٪ محرمانه
                </strong>
                <p>
                  تمام مرسوله‌ها در کارتن‌های پستی مقاوم و کاملاً مات ارسال می‌شوند. روی بسته هیچ نام، نشان تجاری یا اشاره‌ای به نوع کالا درج نمی‌شود.
                </p>
              </div>
            </div>

            <div className="hidden justify-end border-t border-border/40 pt-3 md:flex">
              <Button
                size="lg"
                variant="burgundy"
                className="h-11 px-7 rounded-xl font-medium text-sm shadow-xs transition-colors"
                disabled={busy || !ship || Object.keys(rates).length === 0}
                onClick={submitShipping}
              >
                {busy ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    در حال ثبت…
                  </>
                ) : (
                  <>
                    ادامه به پرداخت
                    <ArrowLeft className="h-4 w-4" />
                  </>
                )}
              </Button>
            </div>
          </section>
        ) : (
          <section aria-label="پرداخت" className="space-y-6">
            {stepHeader}

            <fieldset className="min-w-0 space-y-3">
              <legend className="mb-3 text-sm font-medium text-muted-foreground">روش‌های پرداخت فعال</legend>
              {methods.length === 0 && (
                <div className="rounded-xl border border-dashed border-border/80 p-6 text-center text-sm text-muted-foreground bg-card">
                  درگاه پرداختی در حال حاضر فعال نیست.
                </div>
              )}
              <div className="grid gap-2">
                {methods.map((method) => {
                  const isSelected = payId === method.id;
                  const installment = INSTALLMENT_PROVIDERS.some((provider) => provider.code === method.code);

                  return (
                    <label
                      key={method.id}
                      className={cn(
                        "flex min-w-0 cursor-pointer items-center gap-3 rounded-xl border px-3 py-3 focus-within:ring-2 focus-within:ring-ring sm:px-4",
                        isSelected ? "border-burgundy bg-secondary/60" : "border-border/70 bg-card hover:border-burgundy/40",
                      )}
                    >
                      <input
                        type="radio"
                        name="pay"
                        value={method.id}
                        checked={isSelected}
                        onChange={() => setPayId(method.id)}
                        className="sr-only"
                      />
                      <PaymentGatewayIcon method={method} />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="text-sm font-semibold text-foreground">{formatPaymentTitle(method)}</span>
                          {method.isDefault && <span className="text-xs text-muted-foreground">پیشنهادی</span>}
                        </span>
                        {installment ? (
                          <span className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-xs leading-5">
                            <span className="rounded-md bg-burgundy/10 px-1.5 font-semibold text-burgundy">درگاه اقساطی</span>
                            {installmentAmount && (
                              <span className="text-muted-foreground">
                                ۴ قسط، هر قسط {totalInToman % INSTALLMENT_COUNT !== 0 && "حدود "}
                                <strong className="whitespace-nowrap font-semibold text-burgundy tabular-nums">{installmentAmount}</strong>
                              </span>
                            )}
                          </span>
                        ) : (
                          <span className="mt-1 block text-xs leading-5 text-muted-foreground">
                            {method.description || "پرداخت اینترنتی"}
                          </span>
                        )}
                      </span>
                      <span
                        aria-hidden="true"
                        className={cn(
                          "grid size-5 shrink-0 place-items-center rounded-full border",
                          isSelected ? "border-burgundy bg-burgundy" : "border-border bg-background",
                        )}
                      >
                        {isSelected && <span className="size-2 rounded-full bg-white" />}
                      </span>
                    </label>
                  );
                })}
              </div>
              {installmentAmount && methods.some((method) => INSTALLMENT_PROVIDERS.some((provider) => provider.code === method.code)) && (
                <p className="text-xs leading-6 text-muted-foreground">
                  مبلغ هر قسط با فرض پوشش کامل سفارش توسط اعتبار محاسبه شده است.
                </p>
              )}
            </fieldset>

            {walletOn && (
              <label
                className={cn(
                  "group relative flex cursor-pointer items-center justify-between gap-4 rounded-xl border p-4 transition-colors duration-150 select-none",
                  creditApplied
                    ? "border-burgundy bg-burgundy/[0.02]"
                    : "border-border/70 bg-card hover:border-border hover:bg-muted/15"
                )}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border/70 bg-card text-burgundy">
                    <WalletIcon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <span className="block text-sm font-semibold text-foreground">
                      استفاده از موجودی کیف پول
                    </span>
                    <span className="block text-xs text-muted-foreground mt-0.5 font-tabular-nums">
                      موجودی قابل استفاده: {formatPrice(wallet?.balance)}
                    </span>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={creditApplied}
                  disabled={busy}
                  onChange={(e) => toggleCredit(e.target.checked)}
                  className="h-4.5 w-4.5 rounded border-border accent-burgundy cursor-pointer"
                />
              </label>
            )}

            <div className="rounded-xl border border-border/70 bg-card p-4 space-y-2">
              <div className="flex items-center justify-between">
                <label htmlFor="note" className="text-sm font-medium text-foreground">
                  توضیحات سفارش (اختیاری)
                </label>
                <span className="text-xs text-muted-foreground font-tabular-nums">
                  {formatNumber(note.length)} / {formatNumber(1000)}
                </span>
              </div>
              <Textarea
                id="note"
                value={note}
                onChange={(e) => handleNoteChange(e.target.value)}
                maxLength={1000}
                placeholder="اگر نکته‌ای درباره زمان ارسال یا تحویل دارید بنویسید…"
                className="min-h-[80px] rounded-lg border-border/70 text-sm focus-visible:ring-burgundy/25 focus-visible:border-burgundy"
              />
            </div>

            <div className="flex items-start gap-3 rounded-xl border border-border/70 bg-muted/20 p-4 text-xs text-muted-foreground">
              <Lock className="h-4 w-4 text-foreground/60 shrink-0 mt-0.5" />
              <div className="leading-relaxed space-y-0.5">
                <strong className="font-medium text-foreground block">
                  پرداخت مستقیم شاپرک (بانک مرکزی)
                </strong>
                <p>
                  کلیه تراکنش‌ها در بستر امن شبکه شاپرک و با رمزنگاری استاندارد SSL ۲۵۶ بیتی انجام می‌شوند.
                </p>
              </div>
            </div>

            {payMessage && (
              <p role="alert" className="rounded-xl border border-amber-300/80 bg-amber-50/70 p-4 text-xs text-amber-900 leading-relaxed">
                {payMessage}
              </p>
            )}

            <div className="hidden justify-end border-t border-border/40 pt-3 md:flex">
              <Button
                size="lg"
                variant="burgundy"
                disabled={busy || !payId}
                onClick={pay}
                className="h-11 px-7 rounded-xl font-medium text-sm shadow-xs transition-colors"
              >
                {busy ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    در حال انتقال به درگاه…
                  </>
                ) : (
                  <>
                    پرداخت و ثبت نهایی
                    <Check className="h-4 w-4" />
                  </>
                )}
              </Button>
            </div>
          </section>
        )}
      </div>

      {/* Summary */}
      {cart ? (
      <aside className="checkout-order-summary h-fit lg:sticky lg:top-40" aria-label="خلاصه سفارش">
        <header className="checkout-summary-heading"><div><h2>خلاصه سفارش</h2><p>{formatNumber((invoice?.items ?? cart.items).reduce((total, item) => total + item.quantity, 0))} کالا در سبد خرید</p></div><Link href="/cart">ویرایش سبد</Link></header>
        <ul className="checkout-summary-products">
          {(invoice?.items ?? cart.items.map((c) => ({ id: c.id, name: c.product.name, image: c.product.image, attributes: c.product.attributes, quantity: c.quantity, lineTotal: c.lineTotal }))).map((it) => (
            <li key={it.id} className="checkout-summary-product">
              <div className="checkout-summary-image"><ProductImage src={it.image?.url} alt={it.name} sizes="64px" /></div>
              <div className="checkout-summary-product-copy"><h3>{it.name}</h3>
                <p className="checkout-summary-options">{it.attributes.filter((attribute) => attribute.attributeType === "differentiator").map((attribute) => `${attribute.name}: ${attrValue(attribute)}`).join(" · ")}</p>
                <div className="checkout-summary-product-price"><span>تعداد: {formatNumber(it.quantity)}</span><strong>{formatPrice(it.lineTotal)}</strong></div>
              </div>
            </li>
          ))}
        </ul>
        {invoice ? (
          <dl className="checkout-summary-totals">
            <div className="flex justify-between"><dt>جمع کالاها</dt><dd>{formatPrice(invoice.netTotal)}</dd></div>
            {invoice.discountTotal > 0 && <div className="flex justify-between text-burgundy"><dt>تخفیف</dt><dd>-{formatPrice(invoice.discountTotal)}</dd></div>}
            {invoice.couponTotal > 0 && <div className="flex justify-between text-burgundy"><dt>کد تخفیف</dt><dd>-{formatPrice(invoice.couponTotal)}</dd></div>}
            {invoice.shippingTotal > 0 ? (
              <div className="flex justify-between"><dt>ارسال</dt><dd>{formatPrice(invoice.shippingTotal)}</dd></div>
            ) : (step === "shipping" || step === "payment") ? (
              <div className="flex justify-between"><dt>ارسال</dt><dd className="text-xs text-muted-foreground font-medium">پس کرایه</dd></div>
            ) : null}
            {invoice.vat > 0 && <div className="flex justify-between"><dt>مالیات</dt><dd>{formatPrice(invoice.vat)}</dd></div>}
            {invoice.creditTotal > 0 && <div className="flex justify-between text-burgundy"><dt>اعتبار کیف پول</dt><dd>-{formatPrice(invoice.creditTotal)}</dd></div>}
            <div className="checkout-summary-payable"><dt>مبلغ قابل پرداخت</dt><dd>{formatPrice(invoice.finalTotal)}</dd></div>
          </dl>
        ) : (
          <dl className="checkout-summary-totals">
            <div className="flex justify-between"><dt>جمع کالاها</dt><dd>{formatPrice(cart.netTotal)}</dd></div>
            <div className="checkout-summary-payable"><dt>مبلغ قابل پرداخت</dt><dd>{formatPrice(cart.grossTotal ?? cart.netTotal)}</dd></div>
          </dl>
        )}
        {invoice && (
          hasAppliedCoupon ? (
            <div className="checkout-summary-coupon-applied">
              <div className="coupon-info">
                <Tag className="h-4 w-4 text-burgundy shrink-0" />
                <div className="flex flex-col">
                  <div className="flex items-center gap-2">
                    <span className="coupon-badge">{appliedCouponCode}</span>
                    <span className="coupon-status">اعمال شد</span>
                  </div>
                  {invoice.couponTotal > 0 && (
                    <span className="text-[11px] text-muted-foreground mt-0.5">
                      تخفیف: {formatPrice(invoice.couponTotal)}
                    </span>
                  )}
                </div>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={removeCoupon}
                disabled={busy}
                className="coupon-remove-btn"
                aria-label="حذف کد تخفیف"
              >
                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                <span>حذف</span>
              </Button>
            </div>
          ) : (
            <form className="checkout-summary-coupon" onSubmit={(event) => { event.preventDefault(); if (!busy) void applyCoupon(); }}>
              <label htmlFor="checkout-coupon">کد تخفیف دارید؟</label>
              <div>
                <Input id="checkout-coupon" placeholder="کد را وارد کنید" value={coupon} onChange={(e) => setCoupon(e.target.value)} dir="ltr" className="text-end" autoCapitalize="none" autoComplete="off" disabled={busy} />
                <Button type="submit" variant="outline" disabled={busy || !coupon.trim()}>اعمال کد</Button>
              </div>
            </form>
          )
        )}
        {step === "address" && (
          <Button
            type="submit"
            form="checkout-address-form"
            size="lg"
            variant="burgundy"
            className="shipping-summary-continue"
            disabled={busy || !addressReady}
          >
            {busy ? "در حال ثبت…" : "ثبت اطلاعات ارسال"}
          </Button>
        )}
        {invoice && step === "shipping" && (
          <Button
            type="button"
            size="lg"
            variant="burgundy"
            className="shipping-summary-continue"
            disabled={busy || !ship || Object.keys(rates).length === 0}
            onClick={submitShipping}
          >
            {busy ? "در حال ثبت…" : "ادامه به پرداخت"}
          </Button>
        )}
        {invoice && step === "payment" && (
          <Button
            type="button"
            size="lg"
            variant="burgundy"
            className="shipping-summary-continue"
            disabled={busy || !payId}
            onClick={pay}
          >
            {busy ? "در حال انتقال…" : "پرداخت و ثبت نهایی"}
          </Button>
        )}
      </aside>
      ) : (
        <aside className="checkout-order-summary h-fit" aria-label="خلاصه سفارش" aria-busy={!initError}>
          <h2 className="text-lg font-semibold">خلاصه سفارش</h2>
          {!initError && <Skeleton className="mt-4 h-20 w-full" />}
        </aside>
      )}
      {(invoice || step === "address") && (
        <div className="shipping-mobile-continue">
          <div className="shipping-mobile-price">
            <span className="shipping-mobile-label">مبلغ قابل پرداخت</span>
            <strong className="shipping-mobile-amount">{cart ? formatPrice(invoice?.finalTotal ?? cart.grossTotal ?? cart.netTotal) : "—"}</strong>
          </div>
          {step === "address" ? (
            <Button
              type="submit"
              form="checkout-address-form"
              size="lg"
              variant="burgundy"
              className="shipping-mobile-btn h-11"
              disabled={busy || !addressReady}
            >
              {busy ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  در حال ثبت…
                </>
              ) : (
                "ثبت اطلاعات ارسال"
              )}
            </Button>
          ) : step === "shipping" ? (
            <Button
              type="button"
              onClick={submitShipping}
              size="lg"
              variant="burgundy"
              className="shipping-mobile-btn h-11"
              disabled={busy || !ship || Object.keys(rates).length === 0}
            >
              {busy ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  در حال ثبت…
                </>
              ) : (
                "ادامه به پرداخت"
              )}
            </Button>
          ) : (
            <Button
              type="button"
              onClick={pay}
              size="lg"
              variant="burgundy"
              className="shipping-mobile-btn h-11"
              disabled={busy || !payId}
            >
              {busy ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  در حال انتقال…
                </>
              ) : (
                "پرداخت و ثبت نهایی"
              )}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
