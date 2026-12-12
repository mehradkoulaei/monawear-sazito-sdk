"use client";

import { useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronsUpDown } from "lucide-react";
import { formatNumber } from "@/lib/utils";
import styles from "./account-interactions.module.css";

const rowHeight = 40;

export function OrderPagePicker({ page, pages }: { page: number; pages: number }) {
  const [open, setOpen] = useState(false);
  const [selection, setSelection] = useState(page);
  const wheel = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (open) wheel.current?.scrollTo({ top: (page - 1) * rowHeight, behavior: "instant" });
  }, [open, page]);

  function scrollToPage(value: number, animate = false) {
    const nextPage = Math.min(pages, Math.max(1, value));
    const smooth = animate && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    wheel.current?.scrollTo({ top: (nextPage - 1) * rowHeight, behavior: smooth ? "smooth" : "instant" });
  }

  return (
    <details className="relative" onToggle={(event) => {
      const expanded = event.currentTarget.open;
      if (expanded) setSelection(page);
      setOpen(expanded);
    }}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg border border-border/70 bg-card px-3 text-sm font-medium text-burgundy [&::-webkit-details-marker]:hidden">
        صفحهٔ {formatNumber(page)} از {formatNumber(pages)}
        <ChevronsUpDown size={15} aria-hidden="true" />
      </summary>
      {open && (
        <div className="absolute bottom-full start-1/2 z-20 mb-2 w-40 translate-x-1/2 rounded-xl border border-border/70 bg-white p-2 shadow-lg">
          <div className={styles.wheelFrame}>
            <div
              ref={wheel}
              className={styles.wheel}
              role="spinbutton"
              tabIndex={0}
              aria-label="شماره صفحهٔ سفارش‌ها"
              aria-valuenow={selection}
              aria-valuemin={1}
              aria-valuemax={pages}
              onScroll={(event) => setSelection(Math.min(pages, Math.max(1, Math.round(event.currentTarget.scrollTop / rowHeight) + 1)))}
              onClick={(event) => {
                const row = (event.target as HTMLElement).closest<HTMLElement>("[data-order-page]");
                if (row) scrollToPage(Number(row.dataset.orderPage), true);
              }}
              onKeyDown={(event) => {
                const values: Record<string, number> = { ArrowUp: selection + 1, ArrowDown: selection - 1, Home: 1, End: pages };
                const value = values[event.key];
                if (typeof value !== "number") return;
                event.preventDefault();
                scrollToPage(value);
              }}
            >
              {Array.from({ length: pages }, (_, index) => (
                <span key={index} aria-hidden="true" className={styles.wheelRow} data-order-page={index + 1} data-current={selection === index + 1 || undefined}>
                  {formatNumber(index + 1)}
                </span>
              ))}
            </div>
          </div>
          <Link href={`?page=${selection}`} prefetch={false} className="mt-2 flex min-h-10 items-center justify-center rounded-lg bg-burgundy px-2 text-xs font-semibold text-white">
            رفتن به صفحهٔ {formatNumber(selection)}
          </Link>
        </div>
      )}
    </details>
  );
}
