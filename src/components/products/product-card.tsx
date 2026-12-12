"use client";
import * as React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import type { ProductListItem } from "@sazito/client-sdk";
import { AddToCartFeedback, CartQuantityAction, useAddToCartFeedback } from "@/components/cart/add-to-cart-feedback";
import { ProductImage } from "./product-image";
import { ProductInstallmentPrice } from "./product-installment-price";
import { useProductPhotosAvailable } from "./deferred-product-photos";
import { ProductPhotoLink } from "./product-photo-link";
import { summarize } from "@/lib/product";
import { cn, formatNumber, formatPrice, toPath } from "@/lib/utils";

const QuickViewModal = dynamic(() => import("./quick-view-modal").then((module) => module.QuickViewModal), {
  ssr: false,
});

export function ProductCard({
  product,
  priority,
  sizes = "(min-width:1320px) 298px, (min-width:1280px) calc((100vw - 128px) / 4), (min-width:768px) calc((100vw - 96px) / 3), calc((100vw - 42px) / 2)",
  className,
  showDiscount = false,
  showInstallments = false,
}: {
  product: ProductListItem;
  priority?: boolean;
  sizes?: string;
  className?: string;
  showDiscount?: boolean;
  showInstallments?: boolean;
}) {
  const s = summarize(product);
  const single = product.variants?.find((variant) => variant.id === s.singleVariantId);
  const needsForm = !!(product.dynamicFormId || single?.dynamicFormId);
  const cartFeedback = useAddToCartFeedback(s.singleVariantId, !needsForm);
  const { addWithFeedback, status, busy } = cartFeedback;
  const min = single?.minOrderQuantity || 1;
  const max = single?.hasMaxOrder ? single.maxOrderQuantity : single?.isStockManaged ? single.stockQuantity : 99;
  const [picker, setPicker] = React.useState<"unopened" | "open" | "closed">("unopened");
  const primary = product.images?.[0];
  const photoAvailable = useProductPhotosAvailable();
  const href = toPath(product.url);

  const quickAdd = async (e: React.MouseEvent) => {
    e.preventDefault();
    if (!s.available) return;
    if (s.singleVariantId && !needsForm) await addWithFeedback(s.singleVariantId, min);
    else if (!needsForm) setPicker("open");
    else window.location.assign(href);
  };

  return (
    <article className={cn("product-card group relative flex flex-col h-full", className)}>
      <div className="product-card-media relative">
        <ProductPhotoLink href={href} label={product.name}>
          <div data-product-card-photo className="product-card-photo relative aspect-[3/4] overflow-hidden rounded-xl bg-[#faf7f8] border border-border/40">
            {photoAvailable && <ProductImage
              imageId={primary?.id}
              src={primary?.url}
              alt={primary?.alt || product.name}
              sizes={sizes}
              priority={priority}
            />}
            {showDiscount && s.available && s.discount > 0 && (
              <span className="absolute start-2 top-2 z-10 rounded-md border border-burgundy/10 bg-card px-2 py-1 text-xs font-semibold text-burgundy">
                {formatNumber(s.discount)}٪ تخفیف
              </span>
            )}
            {!s.available && (
              <div className="absolute start-2 top-2 z-10">
                <span className="inline-flex items-center rounded-md bg-zinc-900/80 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur-xs">
                  ناموجود
                </span>
              </div>
            )}
          </div>
        </ProductPhotoLink>
      </div>

      <div className="product-card-copy flex flex-1 flex-col justify-between pt-3">
        <div className="space-y-1">
          <h3 className="min-h-[38px] md:min-h-[42px]">
            <Link
              href={href}
              className="product-card-title line-clamp-2 text-xs md:text-[13px] font-normal leading-relaxed text-foreground transition-colors hover:text-burgundy"
            >
              {product.name}
            </Link>
          </h3>
          {s.available && (
            <div className="product-card-prices flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="text-xs md:text-sm font-semibold text-burgundy">{formatPrice(s.price)}</span>
              {s.originalPrice && s.discount > 0 && (
                <span className="text-[11px] md:text-xs text-muted-foreground/70 line-through">
                  {formatPrice(s.originalPrice)}
                </span>
              )}
            </div>
          )}
          {showInstallments && s.available && <ProductInstallmentPrice price={s.price} />}
          {s.colors.length > 0 && (
            <div className="product-card-colors flex items-center gap-1.5 pt-0.5" aria-label="رنگ‌ها">
              {s.colors.slice(0, 5).map((c) => (
                <span
                  key={c.label}
                  title={c.label}
                  className="h-3 w-3 rounded-full border border-black/15 shadow-2xs"
                  style={{ background: c.hex }}
                />
              ))}
              {s.colors.length > 5 && (
                <span className="text-[10px] text-muted-foreground font-medium">
                  +{formatNumber(s.colors.length - 5)}
                </span>
              )}
            </div>
          )}
        </div>

        {s.available ? (
          <CartQuantityAction feedback={cartFeedback} min={min} max={max} compact className="mt-2.5 h-9 w-full md:h-10">
            <button
              type="button"
              onClick={quickAdd}
              disabled={busy || status === "pending"}
              aria-busy={status === "pending"}
              aria-label={status === "idle" ? `افزودن ${product.name} به سبد` : undefined}
              className={cn(
                "mona-press product-card-add flex h-9 md:h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-border/70 bg-card/60 px-2 text-xs font-medium text-foreground hover:border-burgundy hover:bg-burgundy hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-burgundy",
                status === "pending" && "cursor-wait opacity-80"
              )}
            >
              <AddToCartFeedback status={status} operation={cartFeedback.operation} label="افزودن به سبد" compact />
            </button>
          </CartQuantityAction>
        ) : (
          <div className="mt-2.5 flex h-9 md:h-10 w-full items-center justify-center rounded-lg border border-border/40 bg-muted/20 px-2 text-xs font-medium text-muted-foreground/60 select-none">
            <span>ناموجود</span>
          </div>
        )}
      </div>

      {picker !== "unopened" && (
        <QuickViewModal
          product={product}
          open={picker === "open"}
          onOpenChange={(open) => setPicker(open ? "open" : "closed")}
        />
      )}
    </article>
  );
}
