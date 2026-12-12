"use client";

/* BeUI add-to-cart and digit-swap motion adapted for confirmed storefront quantities.
   https://beui.dev/micro-interactions/add-to-cart

MIT License

Copyright (c) 2026 Saurabh Chauhan

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import type { CartProduct } from "@sazito/client-sdk";
import { Check, Minus, Plus, RotateCcw, ShoppingBag, Trash2 } from "lucide-react";
import { cn, formatNumber } from "@/lib/utils";
import { useCart } from "./cart-provider";

export type AddToCartStatus = "idle" | "pending" | "success" | "error";
type CartOperation = "add" | "update" | "remove";

const operationFeedback = {
  add: { pending: "در حال افزودن…", success: "به سبد اضافه شد", error: "افزودن انجام نشد", Icon: ShoppingBag },
  update: { pending: "در حال تغییر تعداد…", success: "تعداد تغییر کرد", error: "تعداد تغییر نکرد", Icon: ShoppingBag },
  remove: { pending: "در حال حذف…", success: "از سبد حذف شد", error: "حذف انجام نشد", Icon: Trash2 },
} as const;

const subscribeToContext = () => () => {};
const emptyServerCart = () => null;

export function useAddToCartFeedback(variantId?: number, inline = true, cartLine?: CartProduct) {
  const { add, update, remove, getCartSnapshot, busy } = useCart();
  // Streamed product cards hydrate against the same empty cart used on the server.
  const hydratedCart = useSyncExternalStore(subscribeToContext, getCartSnapshot, emptyServerCart);
  const matching = !cartLine && inline && variantId ? hydratedCart?.items.filter((item) => item.productVariantId === variantId) : undefined;
  const line = cartLine ?? (matching?.length === 1 && !matching[0].bookingAttributes && !Object.keys(matching[0].formAttributes ?? {}).length
    ? matching[0] : undefined);
  const [action, setAction] = useState<{ operation: CartOperation; status: AddToCartStatus; variantId?: number }>({ operation: "add", status: "idle" });
  const status = action.variantId === variantId ? action.status : "idle";
  const [preview, setPreview] = useState<{ variantId: number; quantity: number } | null>(null);
  const inFlight = useRef(false);

  useEffect(() => {
    if (action.status !== "success" && action.status !== "error") return;
    const timeout = window.setTimeout(() => setAction({ operation: "add", status: "idle" }), 1600);
    return () => window.clearTimeout(timeout);
  }, [action]);

  const mutate = async (operation: CartOperation, id: number, request: () => Promise<boolean>, nextQuantity?: number) => {
    if (inFlight.current || busy) return false;
    inFlight.current = true;
    setAction({ operation, status: "pending", variantId: id });
    if (nextQuantity !== undefined) setPreview({ variantId: id, quantity: nextQuantity });
    try {
      const done = await request();
      setAction({ operation, status: done ? "success" : "error", variantId: id });
      return done;
    } catch {
      setAction({ operation, status: "error", variantId: id });
      return false;
    } finally {
      setPreview(null);
      inFlight.current = false;
    }
  };

  const confirmedQuantity = line?.quantity ?? 0;
  const shownPreview = preview?.variantId === variantId ? preview : null;
  return {
    status,
    operation: action.operation,
    busy,
    quantity: shownPreview?.quantity ?? confirmedQuantity,
    confirmedQuantity,
    addWithFeedback: (id: number, count?: number, attributes?: Record<string, unknown>) => {
      const canPreview = inline && id === variantId && !attributes && (!matching?.length || !!line);
      return mutate(
        "add",
        id,
        () => add(id, count, attributes, !inline),
        canPreview ? confirmedQuantity + (count ?? 1) : undefined,
      );
    },
    changeQuantity: (count: number) => {
      if (!line || count === line.quantity) return Promise.resolve(false);
      return mutate(
        count === 0 ? "remove" : "update",
        line.productVariantId,
        () => count === 0
          ? remove(line.id, line.productVariantId)
          : update(line.id, line.productVariantId, count),
        count,
      );
    },
  };
}

type CartFeedback = ReturnType<typeof useAddToCartFeedback>;

// The BeUI face reacts immediately while the cart confirms the displayed quantity.
export function CartQuantityAction({ feedback, min = 1, max = 99, available = true, compact = false, className, children }: {
  feedback: CartFeedback;
  min?: number;
  max?: number;
  available?: boolean;
  compact?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const { quantity, confirmedQuantity, status, operation, busy, changeQuantity } = feedback;
  const inCart = quantity > 0;
  const previousQuantity = useRef(quantity);
  const wrapper = useRef<HTMLDivElement>(null);
  const transferFocus = useRef(false);
  const previousFaceWidth = useRef(0);
  const removing = quantity <= min;
  const pending = status === "pending";

  useLayoutEffect(() => {
    const before = previousQuantity.current;
    const count = wrapper.current?.querySelector<HTMLElement>(".cart-stepper-count");
    const down = quantity < before;
    const motion = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    const changedFace = (before > 0) !== inCart;
    if (count) {
      count.dataset.direction = down ? "down" : "up";
      if (before > 0 && before !== quantity && motion) {
        const leaving = document.createElement("span");
        leaving.className = "cart-stepper-leaving";
        leaving.textContent = formatNumber(before);
        count.append(leaving);
        const roll = leaving.animate(
          [{ opacity: 1 }, { opacity: 0, transform: `translateY(${down ? 45 : -45}%)` }],
          { duration: 140, easing: "cubic-bezier(.22,1,.36,1)" },
        );
        void roll.finished.then(() => leaving.remove(), () => leaving.remove());
      }
    }
    previousQuantity.current = quantity;
    if (changedFace) {
      const width = previousFaceWidth.current;
      wrapper.current?.toggleAttribute("data-returned", !inCart && width > 0);
      const face = wrapper.current?.querySelector<HTMLElement>(":scope > button, .cart-stepper");
      const next = face?.offsetWidth ?? 0;
      // A rejected request can bring back the old face, starting from the visible pill width.
      previousFaceWidth.current = pending ? next : 0;
      if (motion && face && width && next && Math.abs(next - width) >= 1) {
        face.animate([{ width: `${width}px` }, { width: `${next}px` }], {
          duration: 240,
          easing: "cubic-bezier(.22,1,.36,1)",
        });
      }
    }
    if (pending || busy) return;
    previousFaceWidth.current = 0;
    const active = document.activeElement;
    if (transferFocus.current && (active === document.body || wrapper.current?.contains(active))) {
      const focus = wrapper.current?.querySelector<HTMLButtonElement>(
        inCart ? "button:last-child:not(:disabled)" : "button:not(:disabled)",
      ) ?? wrapper.current?.querySelector<HTMLButtonElement>("button:not(:disabled)");
      focus?.focus();
    }
    transferFocus.current = false;
  }, [quantity, inCart, pending, busy]);

  return (
    <div ref={wrapper} className={cn("cart-quantity-action", className)} data-compact={compact || undefined} data-preview={quantity !== confirmedQuantity || undefined} onClickCapture={(event) => {
      if (!(event.target as HTMLElement).closest("button")) return;
      transferFocus.current = event.detail === 0;
      previousFaceWidth.current = wrapper.current?.querySelector<HTMLElement>(":scope > button, .cart-stepper")?.offsetWidth ?? 0;
    }}>
      <span className="sr-only" role="status">
        {status !== "idle" ? operationFeedback[operation][status] : confirmedQuantity > 0 ? `${formatNumber(confirmedQuantity)} عدد در سبد خرید` : ""}
      </span>
      {inCart ? (
        <div className={cn("cart-stepper", compact && "cart-stepper-compact")} role="group" aria-label="تعداد در سبد خرید" aria-busy={pending}>
          <button type="button" className="cart-stepper-side" disabled={busy || pending}
            aria-label={removing ? "حذف از سبد خرید" : "کاهش تعداد در سبد"}
            onClick={() => void changeQuantity(removing ? 0 : quantity - 1)}>
            {removing ? <Trash2 aria-hidden="true" size={16} /> : <Minus aria-hidden="true" size={16} />}
          </button>
          <span className="cart-stepper-count" aria-hidden="true">
            <span key={quantity} aria-hidden="true">{formatNumber(quantity)}</span>
          </span>
          <button type="button" className="cart-stepper-side" disabled={busy || pending || !available || quantity >= max}
            aria-label="افزایش تعداد در سبد" onClick={() => void changeQuantity(quantity + 1)}>
            <Plus aria-hidden="true" size={16} />
          </button>
        </div>
      ) : children}
    </div>
  );
}

export function AddToCartFeedback({ status, operation = "add", label, compact = false }: {
  status: AddToCartStatus;
  operation?: CartOperation;
  label: string;
  compact?: boolean;
}) {
  const action = operationFeedback[operation];
  const text = status === "idle" ? label : action[status];
  const Icon = status === "idle" ? (compact ? Plus : ShoppingBag) : status === "success" ? Check : status === "error" ? RotateCcw : action.Icon;
  return (
    <span key={status} className="cart-add-feedback" data-status={status}>
      <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      <span>{text}</span>
    </span>
  );
}
