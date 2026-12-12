"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check } from "lucide-react";
import { siteConfig } from "@/config/site";
import { formatNumber, formatPrice, toFaDigits } from "@/lib/utils";
import type { ReceiptData } from "./receipt-data";
import styles from "./receipt-printer.module.css";

type Stage = "processing" | "printing" | "complete";

const labels = {
  processing: "در حال دریافت اطلاعات سفارش",
  printing: "در حال چاپ رسید",
  preparing: "در حال آماده‌سازی چاپ",
  complete: "سفارش ثبت شد",
  unavailable: "رسید در دسترس نیست",
};

function price(amount?: number) {
  return formatPrice(amount) || "اعلام نشده";
}

function Receipt({ data }: { data: ReceiptData }) {
  const paidInFull = data.total !== undefined && data.total === data.paid;
  return (
    <>
      <header className={styles.receiptHeader}>
        <span className={styles.receiptBrand} aria-hidden="true">M</span>
        <h2>{siteConfig.name}</h2>
        <p>رسید سفارش</p>
      </header>
      <dl className={styles.details}>
        <div><dt>شماره سفارش</dt><dd><bdi>{toFaDigits(data.orderNumber)}</bdi></dd></div>
        <div><dt>تاریخ ثبت</dt><dd>{data.date || "اعلام نشده"}</dd></div>
        <div><dt>نام مشتری</dt><dd>{data.customer || "اعلام نشده"}</dd></div>
      </dl>
      <ul className={styles.items} aria-label="اقلام سفارش">
        {data.items.map((item, index) => (
          <li key={`${item.id}-${index}`}>
            <div>
              <p>{item.name}</p>
              <p className={styles.unitPrice}>{formatNumber(item.quantity)} عدد × {price(item.unitPrice)}</p>
            </div>
            <bdi className={styles.amount}>{price(item.lineTotal)}</bdi>
          </li>
        ))}
      </ul>
      <dl className={styles.details}>
        <div><dt>جمع جزء</dt><dd>{price(data.subtotal)}</dd></div>
        {!!data.discount && <div><dt>تخفیف</dt><dd>{price(data.discount)}</dd></div>}
        <div><dt>هزینهٔ ارسال</dt><dd>{price(data.shipping)}</dd></div>
        {!!data.tax && <div><dt>مالیات</dt><dd>{price(data.tax)}</dd></div>}
        {!!data.credit && <div><dt>اعتبار کیف پول</dt><dd>{price(data.credit)}</dd></div>}
        <div className={styles.total}>
          <dt>{paidInFull ? "مبلغ پرداخت‌شده" : "مبلغ نهایی سفارش"}</dt>
          <dd>{price(data.total)}</dd>
        </div>
        {!paidInFull && <div><dt>مبلغ پرداخت‌شده</dt><dd>{price(data.paid)}</dd></div>}
      </dl>
      <dl className={styles.details}>
        <div><dt>روش پرداخت</dt><dd>{data.paymentMethod || "اعلام نشده"}</dd></div>
        <div><dt>وضعیت پرداخت</dt><dd>{data.paymentStatus || "اعلام نشده"}</dd></div>
      </dl>
    </>
  );
}

export function ReceiptPrinter({ receipt, unavailable = false, orderId, children }: {
  receipt: ReceiptData | null;
  unavailable?: boolean;
  orderId: string;
  children?: ReactNode;
}) {
  const [stage, setStage] = useState<Stage>("processing");
  const paper = useRef<HTMLElement>(null);

  useEffect(() => {
    const element = paper.current;
    if (!receipt || !element) return;

    const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const storageKey = `mona:printed-receipt:${orderId}`;
    let seen = false;
    try { seen = sessionStorage.getItem(storageKey) === "1"; } catch { /* Storage can be disabled. */ }

    let active = true;
    let stageComplete = false;
    let animation: ReturnType<typeof import("motion/mini").animate> | undefined;

    const finish = () => {
      if (active) {
        stageComplete = true;
        setStage("complete");
      }
    };
    const reduceMotion = () => {
      if (motionPreference.matches) {
        animation?.stop();
        finish();
      }
    };

    let timer: number;
    let fallbackTimer: number | undefined;
    if (seen || motionPreference.matches) {
      timer = window.setTimeout(finish, 0);
    } else {
      const motion = import("motion/mini").catch(() => null);
      fallbackTimer = window.setTimeout(finish, 1600);
      timer = window.setTimeout(async () => {
        const engine = await motion;
        window.clearTimeout(fallbackTimer);
        if (!active || stageComplete || motionPreference.matches) return;
        if (!engine) {
          finish();
          return;
        }
        const duration = Math.max(1.65, Math.min(2.6, element.offsetHeight / 360));
        try {
          animation = engine.animate(element, {
            transform: ["translateY(-100%)", "translateY(0)"],
          }, {
            duration,
            ease: [0.37, 0, 0.63, 1],
          });
          setStage("printing");
          await animation;
        } catch {
          // The receipt remains available if the browser cannot run the animation.
        } finally {
          finish();
        }
      }, 280);
    }

    motionPreference.addEventListener("change", reduceMotion);
    return () => {
      active = false;
      window.clearTimeout(timer);
      window.clearTimeout(fallbackTimer);
      motionPreference.removeEventListener("change", reduceMotion);
      animation?.stop();
    };
  }, [receipt, orderId]);

  useEffect(() => {
    if (stage === "processing") return;
    try { sessionStorage.setItem(`mona:printed-receipt:${orderId}`, "1"); } catch { /* The receipt stays usable. */ }
  }, [stage, orderId]);

  const statusLabel = labels[unavailable ? "unavailable" : stage === "processing" && receipt ? "preparing" : stage];

  return (
    <section className={styles.scene} data-stage={unavailable ? "unavailable" : stage} aria-label="چاپگر رسید سفارش">
      <div className={styles.machine}>
        <div className={styles.machineTop} aria-hidden="true">
          <span className={styles.machineBrand} dir="ltr">MONA</span>
          <div className={styles.controls}><span /><span /></div>
        </div>
        <div className={styles.screen}>
          <div className={styles.display}>
            <span>رسید سفارش</span>
            {receipt && stage !== "processing" && <bdi>{toFaDigits(receipt.orderNumber)}</bdi>}
          </div>
          <p className={styles.status} role="status">
            {stage === "complete" ? <Check size={16} aria-hidden="true" /> : !unavailable && <span className={styles.spinner} aria-hidden="true" />}
            <span key={statusLabel} className={styles.statusLabel}>{statusLabel}</span>
          </p>
        </div>
        <div className={styles.slot} aria-hidden="true" />
      </div>

      {receipt && (
        <div className={styles.output}>
          <article
            id="order-receipt"
            ref={paper}
            className={styles.paper}
            aria-label="رسید سفارش"
            aria-hidden={stage !== "complete"}
          >
            <Receipt data={receipt} />
          </article>
        </div>
      )}

      {stage === "complete" && <div className={styles.confirmation}>{children}</div>}
    </section>
  );
}
