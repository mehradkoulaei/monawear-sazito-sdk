"use client";

import Link from "next/link";
import type { CartProduct } from "@sazito/client-sdk";
import { Trash2 } from "lucide-react";
import { ProductImage } from "@/components/products/product-image";
import { attrValue } from "@/lib/product";
import { formatPrice, toPath } from "@/lib/utils";
import { AddToCartFeedback, CartQuantityAction, useAddToCartFeedback } from "./add-to-cart-feedback";
import { useCart } from "./cart-provider";

export function CartLines({ onNavigate }: { onNavigate?: () => void }) {
  const { cart } = useCart();
  return (
    <ul className="divide-y">
      {cart?.items.map((item) => <CartLine key={item.id} item={item} onNavigate={onNavigate} />)}
    </ul>
  );
}

function CartLine({ item, onNavigate }: { item: CartProduct; onNavigate?: () => void }) {
  const { product } = item;
  const feedback = useAddToCartFeedback(item.productVariantId, true, item);
  const min = product.minOrderQuantity || 1;
  const max = product.hasMaxOrder ? (product.maxOrderQuantity ?? Infinity) : Infinity;
  const href = toPath(product.url);

  return (
    <li className="flex gap-3 py-4 sm:gap-4">
      <Link href={href} onClick={onNavigate} className="relative h-28 w-20 shrink-0 overflow-hidden bg-muted">
        {product.image?.url && <ProductImage src={product.image.url} alt={product.image.alt || product.name} sizes="80px" className="object-cover" />}
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <Link href={href} onClick={onNavigate} className="line-clamp-2 text-sm font-medium">{product.name}</Link>
        <p className="mt-1 text-xs text-muted-foreground">
          {product.attributes.filter((attribute) => attribute.attributeType === "differentiator").map((attribute) => `${attribute.name}: ${attrValue(attribute)}`).join("، ")}
        </p>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
          <div className="flex items-center gap-1">
            <CartQuantityAction feedback={feedback} min={min} max={max} compact className="h-9">
              <button type="button" disabled className="border border-border/70 bg-card text-xs text-burgundy">
                <AddToCartFeedback status={feedback.status} operation={feedback.operation} label="حذف از سبد خرید" compact />
              </button>
            </CartQuantityAction>
            {feedback.quantity > min && (
              <button type="button" aria-label="حذف کالا از سبد خرید" disabled={feedback.busy || feedback.status === "pending"} onClick={() => void feedback.changeQuantity(0)} className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-destructive disabled:opacity-40">
                <Trash2 size={16} aria-hidden="true" />
              </button>
            )}
          </div>
          <span className="text-sm font-semibold">{formatPrice(item.lineTotal)}</span>
        </div>
      </div>
    </li>
  );
}
