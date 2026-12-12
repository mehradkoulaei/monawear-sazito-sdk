"use client";
import * as React from "react";
import Link from "next/link";
import { ProductPhotoLink } from "./product-photo-link";
import { ProductImage } from "@/components/products/product-image";
import { ProductInstallmentPrice } from "./product-installment-price";
import { formatPrice } from "@/lib/utils";

interface Item { id: number; name: string; url: string; image: string; price?: number; available?: boolean }

export function RecentlyViewed({ excludeId, showInstallments = false }: { excludeId?: number; showInstallments?: boolean }) {
  const [items, setItems] = React.useState<Item[]>([]);
  React.useEffect(() => {
    try { setItems((JSON.parse(localStorage.getItem("mw_recent") || "[]") as Item[]).filter((i) => i.id !== excludeId).slice(0, 6)); } catch { /* ignore */ }
  }, [excludeId]);
  if (!items.length) return null;
  return (
    <section className="container py-12" aria-label="بازدیدهای اخیر">
      <h2 className="mb-6 text-xl font-bold">بازدیدهای اخیر شما</h2>
      <ul data-product-scroll-rail className="no-scrollbar flex gap-4 overflow-x-auto">
        {items.map((i) => (
          <li key={i.id} className="w-36 shrink-0 md:w-44">
            <ProductPhotoLink href={i.url} label={i.name}>
              <div data-product-card-photo className="relative aspect-[3/4] bg-muted">
                {i.image && <ProductImage imageId={i.image} src={i.image} alt={i.name} sizes="176px" className="object-cover" />}
              </div>
            </ProductPhotoLink>
            <Link href={i.url} className="block">
              <p className="mt-2 line-clamp-1 text-sm">{i.name}</p>
              {i.available !== false && <p className="text-xs text-muted-foreground">{formatPrice(i.price)}</p>}
            </Link>
            {showInstallments && i.available !== false && <ProductInstallmentPrice price={i.price} />}
          </li>
        ))}
      </ul>
    </section>
  );
}
