import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { siteConfig } from "@/config/site";
import { INSTALLMENT_COUNT } from "@/lib/installments";
import { cn, formatNumber } from "@/lib/utils";
import { INSTALLMENT_PROVIDERS, InstallmentProviderMark } from "./installment-provider-mark";

function PaymentProviders({ dock }: { dock: boolean }) {
  return (
    <span className={cn("flex shrink-0 items-center gap-1", !dock && "sm:gap-1.5")}>
      {INSTALLMENT_PROVIDERS.map((provider) => (
        <InstallmentProviderMark
          key={provider.code}
          provider={provider}
          className={dock ? "size-5" : "size-7 sm:size-8"}
        />
      ))}
    </span>
  );
}

export function InstallmentOffer({ price, dock = false, className }: { price: number; dock?: boolean; className?: string }) {
  if (!Number.isFinite(price) || price <= 0) return null;

  const displayedPrice = Math.round(price / siteConfig.priceDivisor);
  const amount = formatNumber(Math.round(displayedPrice / INSTALLMENT_COUNT));
  const approximate = displayedPrice % INSTALLMENT_COUNT !== 0;

  return (
    <Link
      href={siteConfig.installmentGuidePath}
      prefetch={false}
      data-installment-offer={dock ? "dock" : "detail"}
      className={cn(
        "flex min-w-0 items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        dock
          ? "col-span-full min-h-11 rounded-2xl bg-secondary px-2 py-1 text-burgundy hover:bg-burgundy/10"
          : "min-h-16 rounded-xl bg-burgundy px-3 py-2 text-white hover:bg-burgundy/90 sm:gap-3",
        className,
      )}
    >
      {!dock && <PaymentProviders dock={false} />}
      <span
        className={cn(
          "min-w-0 flex-1 text-balance font-medium",
          dock ? "text-xs leading-4" : "border-s border-dashed border-white/35 ps-2 text-sm leading-5 sm:ps-3",
        )}
        title={approximate ? "مبلغ هر قسط به نزدیک‌ترین تومان گرد شده است" : undefined}
      >
        این کالا را در ۴ قسط{" "}
        <strong className="whitespace-nowrap font-bold tabular-nums" data-installment-amount>{amount} تومانی</strong>{" "}
        بخرید
      </span>
      {dock && <PaymentProviders dock />}
      <span className="inline-flex shrink-0 items-center gap-1">
        <span className={cn("sr-only", !dock && "xl:not-sr-only xl:text-xs")}>راهنمای خرید قسطی</span>
        <ChevronLeft size={dock ? 14 : 16} strokeWidth={1.75} aria-hidden="true" />
      </span>
    </Link>
  );
}
