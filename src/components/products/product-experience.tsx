"use client";
import * as React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ChevronLeft, Minus, Plus, Truck, ShieldCheck } from "lucide-react";
import type { DynamicForm, Product, ProductVariant } from "@sazito/client-sdk";
import { InstallmentOffer } from "@/components/checkout/installment-offer";
import { Button } from "@/components/ui/button";
const ProductSuperzoom = dynamic(() => import("./product-superzoom").then((module) => module.ProductSuperzoom));
import { AddToCartFeedback, CartQuantityAction, useAddToCartFeedback } from "@/components/cart/add-to-cart-feedback";
import { DynamicFormFields, validateForm, type FormValues } from "./dynamic-form";
import { ProductImage } from "./product-image";
import { useToast } from "@/components/toast";
import { selectedVariant, variantAvailable, variantChoiceGroups, variantLabel, variantMatches } from "@/lib/product";
import { finishProductTransition, incomingProductImage } from "@/lib/product-transition";
import { cn, discountPercent, formatNumber, formatPrice } from "@/lib/utils";

interface Props {
  product: Product;
  productDetails: Promise<Product | undefined>;
  productId?: number;
  path: string;
  form: DynamicForm | null;
  sizeGuide: React.ReactNode;
  showStockNumber: Promise<boolean>;
  details?: React.ReactNode;
}

export function ProductExperience({ product, productDetails, productId, path, form, sizeGuide, showStockNumber, details }: Props) {
  const [latest, setLatest] = React.useState<Product>();
  React.useEffect(() => {
    let active = true;
    void productDetails.then((data) => { if (active && data) setLatest(data); });
    return () => { active = false; };
  }, [productDetails]);
  const productVariants = latest?.variants ?? product.variants;
  const variants = React.useMemo(() => (productVariants ?? []).filter((v) => v.enabled), [productVariants]);
  const [heroImageId] = React.useState(() =>
    typeof window === "undefined" ? undefined : incomingProductImage(path));
  const productImages = product.images?.length ? product.images : latest?.images;
  const images = React.useMemo(() => {
    const gallery = productImages ?? [];
    const hero = gallery.find((image) => String(image.id) === heroImageId || image.url === heroImageId);
    return hero && hero !== gallery[0] ? [hero, ...gallery.filter((image) => image !== hero)] : gallery;
  }, [productImages, heroImageId]);
  const detailRef = React.useRef<HTMLDivElement>(null);
  const groups = React.useMemo(() => variantChoiceGroups(variants), [variants]);
  const { toast } = useToast();

  const [selection, setSel] = React.useState<Record<string, string>>({});
  const sel = variants.length === 1
    ? Object.fromEntries(groups.map(({ name, values }) => [name, values[0].value]))
    : selection;
  const [showChoiceError, setShowChoiceError] = React.useState(false);
  const choiceTarget = React.useRef<HTMLFieldSetElement>(null);
  const choiceErrorId = React.useId();
  const [qty, setQty] = React.useState(1);
  const [idx, setIdx] = React.useState(0);
  const [lightbox, setLightbox] = React.useState(false);
  const galleryRef = React.useRef<HTMLDivElement>(null);
  const activeImageRef = React.useRef(idx);
  const [formValues, setFormValues] = React.useState<FormValues>({});

  React.useEffect(() => { activeImageRef.current = idx; }, [idx]);
  React.useEffect(() => {
    const gallery = galleryRef.current;
    if (!gallery) return;
    const observer = new ResizeObserver(() => {
      if (window.matchMedia("(max-width: 1023px)").matches) {
        gallery.scrollTo({ left: gallery.clientWidth * activeImageRef.current, behavior: "auto" });
      }
    });
    observer.observe(gallery);
    return () => observer.disconnect();
  }, []);

  const [manualVariantId, setManualVariantId] = React.useState<number | null>(null);
  const chosen = selectedVariant(variants, groups, sel, manualVariantId);
  const availableVariants = React.useMemo(() => variants.filter(variantAvailable).sort((a, b) => a.price - b.price), [variants]);
  const preview = chosen ?? availableVariants[0];
  const missingGroups = groups.filter(({ name }) => !sel[name]);
  const missingSize = missingGroups.find(({ name }) => /سایز|اندازه|size/i.test(name));
  const missingGroup = missingSize ?? missingGroups[0];
  const needsChoice = !chosen && !!preview && (!groups.length || !!missingGroup);
  const choiceError = showChoiceError && needsChoice && (
    <p id={choiceErrorId} role="alert" className="mb-2 text-xs font-semibold leading-6 text-destructive">
      {missingSize ? "لطفا سایز مورد نظر خود را انتخاب بفرمائید" : "لطفاً گزینهٔ مورد نظر خود را انتخاب کنید."}
    </p>
  );
  const requiresForm = !!(form || (latest ?? product).dynamicFormId || chosen?.dynamicFormId);
  const cartFeedback = useAddToCartFeedback(chosen?.id, !requiresForm);
  const { addWithFeedback, status, busy } = cartFeedback;

  const initialHeroVariant = React.useRef(heroImageId ? chosen?.id : undefined);
  React.useLayoutEffect(() => {
    finishProductTransition(detailRef.current);
  }, [path]);

  // Keep the clicked photo first until the customer chooses a different variant.
  // Subsequent variant selections still use the existing gallery behavior.
  React.useEffect(() => {
    if (!chosen?.imageId || initialHeroVariant.current === chosen.id) return;
    initialHeroVariant.current = undefined;
    const i = images.findIndex((im) => im.id === chosen.imageId);
    if (i >= 0) {
      setIdx(i);
      const gallery = galleryRef.current;
      if (gallery && window.matchMedia("(max-width: 1023px)").matches) gallery.scrollTo({ left: gallery.clientWidth * i, behavior: "auto" });
    }
  }, [chosen?.id, chosen?.imageId, images]);

  // recently viewed (UI-only; stores what Sazito returned for products this browser viewed)
  React.useEffect(() => {
    if (!productId) return;
    try {
      const key = "mw_recent";
      const list = JSON.parse(localStorage.getItem(key) || "[]") as Array<{ id: number }>;
      const cheapest = variants.filter(variantAvailable).sort((a, b) => a.price - b.price)[0];
      const next = [{ id: productId, name: product.name, url: path, image: images[0]?.url ?? "", price: cheapest?.price, available: !!cheapest }, ...list.filter((x) => x.id !== productId)].slice(0, 10);
      localStorage.setItem(key, JSON.stringify(next));
    } catch { /* storage unavailable */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId]);

  const optionAvailable = (name: string, value: string) =>
    variants.some((v) => variantAvailable(v) && variantMatches(v, { ...sel, [name]: value }));

  const min = chosen?.minOrderQuantity || 1;
  const max = chosen?.hasMaxOrder ? chosen.maxOrderQuantity : chosen?.isStockManaged ? chosen.stockQuantity : 99;
  React.useEffect(() => { setQty((q) => Math.min(Math.max(q, min), Math.max(min, max || 1))); }, [min, max]);

  const available = !!chosen && variantAvailable(chosen);
  const orderable = available && (!requiresForm || !!form);
  const showPreviewInstallment = !chosen && availableVariants.every((variant) => variant.price === preview?.price);
  const installmentPrice = preview && (orderable || showPreviewInstallment) && Number.isFinite(preview.price) && preview.price > 0 ? preview.price : undefined;
  const pct = discountPercent(preview?.price, preview?.originalPrice);
  const fromPrice = !chosen && availableVariants.some((variant) => variant.price !== preview?.price);
  const displayedPrice = preview ? `${fromPrice ? "از " : ""}${formatPrice(preview.price)}` : "";
  const canPressAdd = orderable || needsChoice;
  const addDisabled = !canPressAdd || busy || status === "pending";

  const chooseOption = (name: string, value: string) => {
    setShowChoiceError(false);
    setSel((current) => ({ ...current, [name]: value }));
  };

  const onAdd = async () => {
    if (needsChoice) {
      setShowChoiceError(true);
      const target = choiceTarget.current;
      target?.querySelector<HTMLButtonElement>("button:not(:disabled):not(.is-unavailable)")?.focus({ preventScroll: true });
      target?.scrollIntoView({
        block: "center",
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
      });
      return;
    }
    if (!chosen || !available) return;
    if (requiresForm && !form) return toast("فرم سفارش بارگذاری نشد. صفحه را دوباره بارگذاری کنید.", "error");
    if (form) {
      const err = validateForm(form, formValues);
      if (err) return toast(err, "error");
    }
    await addWithFeedback(chosen.id, requiresForm ? qty : min, form ? (formValues as Record<string, unknown>) : undefined);
  };

  const selectImage = (index: number) => {
    setIdx(index);
    const gallery = galleryRef.current;
    if (gallery && window.matchMedia("(max-width: 1023px)").matches) {
      gallery.scrollTo({ left: gallery.clientWidth * index, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }
  };
  const gallerySizes = images.length === 1
    ? "(max-width:767px) calc(100vw - 28px), (max-width:1023px) 48vw, (max-width:1319px) 54vw, 700px"
    : "(max-width:767px) calc(100vw - 28px), (max-width:1023px) 48vw, (max-width:1319px) 27vw, 344px";
  const openImage = (index: number) => { setIdx(index); setLightbox(true); };

  return (
    <div ref={detailRef} data-product-gallery={path} className="product-detail container">
      <div className="pdp-gallery">
        <div className="pdp-gallery-grid no-scrollbar" ref={galleryRef} dir="ltr" role="group" aria-label="گالری تصاویر محصول"
          onScroll={(event) => {
            if (window.matchMedia("(min-width: 1024px)").matches) return;
            const gallery = event.currentTarget;
            const next = Math.max(0, Math.min(images.length - 1, Math.round(gallery.scrollLeft / Math.max(gallery.clientWidth, 1))));
            if (next !== idx) setIdx(next);
          }}>
          {images.map((image, i) => (
            <div key={image.id} className="pdp-gallery-cell">
              <button type="button" className="pdp-gallery-image" onClick={() => openImage(i)}
                aria-label={`بزرگ‌نمایی تصویر ${formatNumber(i + 1)} از ${formatNumber(images.length)}: ${product.name}`}>
                <ProductImage imageId={image.id} src={image.url} alt={image.alt || product.name} sizes={gallerySizes} priority={i === 0} />
              </button>
            </div>
          ))}
          {!images.length && <div className="pdp-gallery-empty"><ProductImage alt={product.name} sizes="50vw" /></div>}
          {!!images.length && <button type="button" className="pdp-superzoom-trigger" onClick={() => openImage(0)} aria-label="نمایش تمام‌صفحهٔ تصاویر محصول">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/zoom-default.svg" width={24} height={24} alt="" aria-hidden="true" />
          </button>}
        </div>
        {images.length > 1 && <div className="pdp-gallery-dots" role="group" aria-label="انتخاب تصویر محصول" dir="ltr">
          {images.map((image, i) => <button type="button" key={image.id} onClick={() => selectImage(i)} aria-label={`نمایش تصویر ${formatNumber(i + 1)}`} aria-current={i === idx} className={cn("pdp-gallery-dot", i === idx && "is-active")}><span /></button>)}
        </div>}
      </div>

      {/* Info */}
      <div className="product-info">
        <div className="pdp-heading">
        <p className="pdp-brand" dir="ltr">MONA WEAR</p>
        <h1>{product.name}</h1>
        <div className="pdp-price flex flex-wrap items-baseline gap-x-3 gap-y-1">
          {preview ? (
            <>
              <span className="pdp-current-price">{displayedPrice}</span>
              {pct > 0 && preview.originalPrice && <span className="text-sm text-muted-foreground line-through">{formatPrice(preview.originalPrice)}</span>}
            </>
          ) : null}
        </div>
        {installmentPrice !== undefined && (
          <InstallmentOffer price={installmentPrice} className="mt-4" />
        )}
        </div>

        <div className="pdp-selection-heading"><h2>انتخاب شما</h2>{sizeGuide}</div>

        {groups.map((g) => (
          <fieldset key={g.name} ref={g === missingGroup ? choiceTarget : undefined} aria-describedby={g === missingGroup && choiceError ? choiceErrorId : undefined} className="pdp-option-group">
            <legend className="mb-2 text-sm font-semibold">{g.name}: <span className="font-normal text-muted-foreground">{sel[g.name]}</span></legend>
            {g === missingGroup && choiceError}
            <div className="flex flex-wrap gap-2">
              {g.values.map((v) => {
                const on = sel[g.name] === v.value;
                const ok = optionAvailable(g.name, v.value);
                return v.hex ? (
                  <button type="button" key={v.value} onClick={() => chooseOption(g.name, v.value)} title={v.value} aria-label={ok ? v.value : `${v.value}، ناموجود برای این ترکیب`} aria-pressed={on} className={cn("mona-press pdp-color-option", on && "is-selected", !ok && "is-unavailable")}>
                    <span className="block h-full w-full rounded-full" style={{ background: v.hex }} />
                    {!ok && <span className="absolute inset-0 grid place-items-center text-lg text-foreground/60">⁄</span>}
                  </button>
                ) : (
                  <button type="button" key={v.value} onClick={() => chooseOption(g.name, v.value)} aria-label={ok ? v.value : `${v.value}، ناموجود برای این ترکیب`} aria-pressed={on} className={cn("mona-press pdp-size-option", on && "is-selected", !ok && "is-unavailable")}>{v.value}</button>
                );
              })}
            </div>
          </fieldset>
        ))}
        {!groups.length && variants.length > 1 && (
          <fieldset ref={choiceTarget} aria-describedby={choiceError ? choiceErrorId : undefined} className="pdp-option-group">
            <legend className="mb-2 text-sm font-semibold">گزینه‌ها</legend>
            {choiceError}
            <div className="flex flex-wrap gap-2">
              {variants.map((v) => <button type="button" key={v.id} disabled={!variantAvailable(v)} onClick={() => { setShowChoiceError(false); setManualVariantId(v.id); }} aria-pressed={chosen?.id === v.id} className={cn("mona-press pdp-size-option disabled:opacity-40", chosen?.id === v.id && "is-selected")}>{variantLabel(v)}</button>)}
            </div>
          </fieldset>
        )}

        {form && <div className="mt-6"><DynamicFormFields form={form} values={formValues} onChange={setFormValues} /></div>}
        {requiresForm && !form && <p role="status" className="mt-4 text-sm text-destructive">فرم سفارش بارگذاری نشد. صفحه را دوباره بارگذاری کنید.</p>}

        <div className="pdp-stock" aria-live="polite">
          {chosen ? (available ? (
            <React.Suspense fallback={<StockText variant={chosen} />}>
              <StockWithSettings variant={chosen} showStockNumber={showStockNumber} />
            </React.Suspense>
          ) : <span className="text-destructive">این گزینه ناموجود است.</span>) : needsChoice ? <span>گزینه‌های دلخواهتان را انتخاب کنید.</span> : availableVariants.length > 0 ? <span className="text-destructive">این ترکیب موجود نیست.</span> : null}
        </div>

        {/* Purchase Section (Desktop & Mobile) */}
        <div className="pdp-purchase-container mt-6">
          {/* Desktop Purchase Action Bar */}
          <div className="hidden md:flex items-center gap-3">
            {/* Quantity before adding */}
            {requiresForm && <div
              className="inline-flex items-center h-12 rounded-xl border border-border/80 bg-muted/20 p-1 transition-all duration-300 hover:border-foreground/30 shrink-0"
              role="group"
              aria-label="تعداد محصول"
            >
              <button
                type="button"
                aria-label="کاهش تعداد"
                disabled={qty <= min || !available || busy}
                onClick={() => setQty((q) => Math.max(min, q - 1))}
                className="h-10 w-10 rounded-lg flex items-center justify-center text-foreground/80 hover:bg-card hover:text-foreground mona-press disabled:opacity-25 disabled:pointer-events-none"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span
                className="min-w-10 px-1 text-center font-bold text-sm text-foreground tabular-nums select-none"
                aria-live="polite"
              >
                {formatNumber(qty)}
              </span>
              <button
                type="button"
                aria-label="افزایش تعداد"
                disabled={qty >= Math.max(min, max || 1) || !available || busy}
                onClick={() => setQty((q) => Math.min(Math.max(min, max || 1), q + 1))}
                className="h-10 w-10 rounded-lg flex items-center justify-center text-foreground/80 hover:bg-card hover:text-foreground mona-press disabled:opacity-25 disabled:pointer-events-none"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>}

            <CartQuantityAction feedback={cartFeedback} min={min} max={max} available={available} className="h-12 flex-1">
              <Button
                size="lg"
                variant="burgundy"
                disabled={addDisabled}
                aria-busy={status === "pending"}
                onClick={onAdd}
                className={cn(
                  "h-12 flex-1 rounded-xl text-base font-semibold shadow-xs",
                  canPressAdd
                    ? "bg-burgundy text-white hover:bg-burgundy/90"
                    : "bg-muted text-muted-foreground border border-border/80 cursor-not-allowed hover:bg-muted"
                )}
              >
                {canPressAdd ? <AddToCartFeedback status={status} operation={cartFeedback.operation} label="افزودن به سبد خرید" /> : "ناموجود"}
              </Button>
            </CartQuantityAction>
          </div>

          {/* Quick Reassurance Badges on Desktop */}
          <div className="hidden md:flex items-center gap-4 mt-3 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5 text-burgundy" />
              <span>ضمانت اصالت و سلامت کالا</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <Truck className="h-3.5 w-3.5 text-burgundy" />
              <span>ارسال سریع و محرمانه</span>
            </span>
          </div>

          {/* Mobile Fixed Purchase Dock */}
          <div
            className="pdp-purchase"
            data-with-form={requiresForm || undefined}
            data-with-installments={installmentPrice !== undefined || undefined}
          >
            {installmentPrice !== undefined && <InstallmentOffer price={installmentPrice} dock />}
            {/* Price Info on Mobile */}
            {preview ? (
              <div className="flex flex-col items-start justify-center min-w-0">
                <span className="pdp-purchase-price font-bold text-burgundy">
                  {displayedPrice}
                </span>
                {pct > 0 && preview.originalPrice && (
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="text-[11px] text-muted-foreground line-through">
                      {formatPrice(preview.originalPrice)}
                    </span>
                    <span className="rounded-full bg-destructive/10 px-1.5 py-0.5 text-[10px] font-semibold text-destructive">
                      {formatNumber(pct)}٪
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <span className="text-xs text-muted-foreground">انتخاب گزینه‌ها</span>
            )}

            {/* Stepper + CTA on Mobile */}
            <div className="pdp-purchase-actions flex items-center gap-2">
              {requiresForm && <div
                className="inline-flex items-center h-11 rounded-xl border border-border/80 bg-muted/30 p-0.5"
                role="group"
                aria-label="تعداد محصول"
              >
                <button
                  type="button"
                  aria-label="کاهش تعداد"
                  disabled={qty <= min || !available || busy}
                  onClick={() => setQty((q) => Math.max(min, q - 1))}
                  className="h-9 w-8 rounded-lg flex items-center justify-center text-foreground/80 hover:bg-card mona-press disabled:opacity-25"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="w-6 text-center text-xs font-bold tabular-nums" aria-live="polite">
                  {formatNumber(qty)}
                </span>
                <button
                  type="button"
                  aria-label="افزایش تعداد"
                  disabled={qty >= Math.max(min, max || 1) || !available || busy}
                  onClick={() => setQty((q) => Math.min(Math.max(min, max || 1), q + 1))}
                  className="h-9 w-8 rounded-lg flex items-center justify-center text-foreground/80 hover:bg-card mona-press disabled:opacity-25"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>}

              <CartQuantityAction feedback={cartFeedback} min={min} max={max} available={available} className="h-11">
                <Button
                  size="default"
                  variant="burgundy"
                  disabled={addDisabled}
                  aria-busy={status === "pending"}
                  onClick={onAdd}
                  className={cn(
                    "h-11 px-4 sm:px-5 rounded-xl font-semibold text-xs sm:text-sm shadow-xs",
                    canPressAdd
                      ? "bg-burgundy text-white hover:bg-burgundy/90"
                      : "bg-muted text-muted-foreground border border-border/80 cursor-not-allowed"
                  )}
                >
                  {canPressAdd ? <AddToCartFeedback status={status} operation={cartFeedback.operation} label="افزودن به سبد" /> : "ناموجود"}
                </Button>
              </CartQuantityAction>
            </div>
          </div>
        </div>
        <div className="pdp-services">
          <p><Truck size={19} strokeWidth={1.4} aria-hidden="true" /><span>روش‌های ارسال را هنگام ثبت سفارش ببینید.</span></p>
          <p><ShieldCheck size={19} strokeWidth={1.4} aria-hidden="true" /><span>پرداخت از طریق درگاه‌های فعال فروشگاه</span></p>
          <Link href="/order-tracking">پیگیری سفارش <ChevronLeft size={14} aria-hidden="true" /></Link>
        </div>
        {details}
        {chosen?.sku && <p className="pdp-sku">کد محصول: <span dir="ltr">{chosen.sku}</span></p>}
      </div>

      {lightbox && <ProductSuperzoom images={images} index={idx} name={product.name} onIndexChange={selectImage} onClose={() => setLightbox(false)} />}
    </div>
  );
}


function StockWithSettings({ variant, showStockNumber }: { variant: ProductVariant; showStockNumber: Promise<boolean> }) {
  return <StockText variant={variant} showStockNumber={React.use(showStockNumber)} />;
}

function StockText({ variant, showStockNumber = false }: { variant: ProductVariant; showStockNumber?: boolean }) {
  const quantity = formatNumber(variant.stockQuantity);
  const label = !variant.isStockManaged ? "موجود" : showStockNumber
    ? `موجود (${quantity} عدد)`
    : variant.stockQuantity <= 3 ? `تنها ${quantity} عدد باقی مانده` : "موجود";
  return <span className="text-emerald-700">{label}</span>;
}
