"use client";

import { useState } from "react";
import { estimateInstallments } from "@/lib/installments";
import { cn, formatNumber } from "@/lib/utils";

const paymentLabels = ["امروز", "ماه بعد", "دو ماه بعد", "سه ماه بعد"];

function parseToman(value: string): number | null {
  const normalized = value
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 1776))
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 1632))
    .replace(/[\s,٬،]/g, "");

  if (!/^\d+$/.test(normalized)) return null;
  const amount = Number(normalized);
  return Number.isSafeInteger(amount) ? amount : null;
}

function AmountInput({ id, label, placeholder, value, onChange, allowZero = false }: {
  id: string;
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  allowZero?: boolean;
}) {
  const amount = parseToman(value);
  const invalid = value.trim() !== "" && (amount === null || (!allowZero && amount === 0));

  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-semibold">{label}</label>
      <div className="flex items-center gap-2 rounded-xl border border-border bg-background px-3 focus-within:border-burgundy focus-within:ring-1 focus-within:ring-burgundy">
        <input
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder={placeholder}
          value={value}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? `${id}-error` : undefined}
          onChange={(event) => onChange(event.target.value)}
          onBlur={() => { if (amount !== null) onChange(formatNumber(amount)); }}
          className="h-12 min-w-0 w-full bg-transparent text-base font-semibold tabular-nums outline-none placeholder:font-normal"
        />
        <span className="text-xs text-muted-foreground">تومان</span>
      </div>
      {invalid && (
        <p id={`${id}-error`} className="mt-1 text-xs text-destructive">
          مبلغ را به تومان و به‌صورت عدد صحیح{allowZero ? "" : " بیشتر از صفر"} وارد کنید.
        </p>
      )}
    </div>
  );
}

export function InstallmentCalculator() {
  const [purchaseText, setPurchaseText] = useState("");
  const [creditText, setCreditText] = useState("");
  const purchase = parseToman(purchaseText) ?? 0;
  const credit = parseToman(creditText);
  const estimate = purchase > 0 && credit !== null ? estimateInstallments(purchase, credit) : null;
  const coverage = estimate ? Math.round((estimate.financed / purchase) * 100) : 0;

  return (
    <section id="installment-calculator" aria-labelledby="installment-calculator-title" className="mb-8 rounded-2xl border border-border bg-background p-4 sm:p-6">
      <header className="mb-5 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div>
          <h2 id="installment-calculator-title" className="text-xl font-bold text-burgundy">محاسبه‌گر خرید در ۴ قسط</h2>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">مبلغ خرید و اعتبار در دسترس را وارد کنید تا سهم امروز و سه ماه بعد را ببینید.</p>
        </div>
        <button
          type="button"
          onClick={() => { setPurchaseText(formatNumber(3_000_000)); setCreditText(formatNumber(2_000_000)); }}
          className="min-h-11 rounded-lg border border-border px-3 text-xs font-semibold text-burgundy hover:bg-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-burgundy"
        >
          امتحان با مبلغ نمونه
        </button>
      </header>

      <div className="grid items-start gap-4 md:grid-cols-2">
        <div className="space-y-4">
          <AmountInput id="installment-purchase" label="مبلغ خرید" placeholder="مثلاً ۳٬۰۰۰٬۰۰۰" value={purchaseText} onChange={setPurchaseText} />
          <AmountInput id="installment-credit" label="اعتبار در دسترس" placeholder="مثلاً ۲٬۰۰۰٬۰۰۰" value={creditText} onChange={setCreditText} allowZero />

          {purchase > 0 && (
            <div className="rounded-xl border border-border bg-secondary/50 px-3 py-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <label htmlFor="installment-credit-range" className="font-medium">پوشش مبلغ خرید با اعتبار</label>
                <span className="font-bold text-burgundy tabular-nums">{formatNumber(coverage)}٪</span>
              </div>
              <input
                id="installment-credit-range"
                type="range"
                min={0}
                max={100}
                value={coverage}
                aria-valuetext={`${formatNumber(coverage)} درصد مبلغ خرید`}
                onChange={(event) => setCreditText(formatNumber(Math.round(purchase * (Number(event.target.value) / 100))))}
                className="block h-10 w-full cursor-pointer accent-burgundy focus-visible:outline focus-visible:outline-2 focus-visible:outline-burgundy"
              />
              <div aria-hidden="true" className="flex justify-between text-xs text-muted-foreground">
                <span>بدون اعتبار</span>
                <span>اعتبار کامل</span>
              </div>
            </div>
          )}
        </div>

        <div className="min-w-0 rounded-xl bg-secondary/65 p-3 sm:p-4">
          <p className="text-sm font-semibold">برنامهٔ پرداخت</p>
          <div role="status" aria-atomic="true">
            {estimate ? (
              <>
                <ol className="mt-3 grid grid-cols-2 gap-2">
                  {estimate.payments.map((amount, index) => (
                    <li key={paymentLabels[index]} className={cn("min-w-0 rounded-lg border p-2.5", index === 1 && amount > 0 ? "border-transparent bg-burgundy text-white" : "border-border bg-background")}>
                      <span className={cn("block text-xs", index === 1 && amount > 0 ? "text-white/85" : "text-muted-foreground")}>
                        {index === 1 ? "قسط بعدی · ماه بعد" : paymentLabels[index]}
                      </span>
                      <span data-installment-payment={index + 1} className="mt-1 block text-sm font-bold tabular-nums [overflow-wrap:anywhere]">
                        {formatNumber(amount)} <span className="text-xs font-medium">تومان</span>
                      </span>
                    </li>
                  ))}
                </ol>
                {estimate.financed === 0 ? (
                  <p className="mt-3 text-xs leading-6 text-muted-foreground">با اعتبار صفر، کل مبلغ امروز پرداخت می‌شود.</p>
                ) : estimate.dueUpfront > 0 && (
                  <p className="mt-3 text-xs leading-6 text-muted-foreground">
                    پرداخت امروز شامل <strong>{formatNumber(estimate.dueUpfront)} تومان</strong> اختلاف مبلغ خرید و اعتبار است.
                  </p>
                )}
              </>
            ) : (
              <p className="mt-3 min-h-24 text-sm leading-7 text-muted-foreground">با وارد کردن هر دو مبلغ، پرداخت امروز و اقساط بعدی همین‌جا نمایش داده می‌شود.</p>
            )}
          </div>
          <p className="mt-3 border-t border-border pt-2 text-xs leading-6 text-muted-foreground">
            مبلغ‌ها برآوردند. مبلغ نهایی و زمان پرداخت را درگاه اعتباری هنگام خرید مشخص می‌کند.
          </p>
        </div>
      </div>
    </section>
  );
}
