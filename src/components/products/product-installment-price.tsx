import { INSTALLMENT_PROVIDERS, InstallmentProviderMark } from "@/components/checkout/installment-provider-mark";
import { siteConfig } from "@/config/site";
import { INSTALLMENT_COUNT } from "@/lib/installments";
import { formatNumber } from "@/lib/utils";

const installmentCount = formatNumber(INSTALLMENT_COUNT);

export function ProductInstallmentPrice({ price }: { price?: number }) {
  if (typeof price !== "number" || !Number.isFinite(price) || price <= 0) return null;

  const displayedPrice = Math.round(price / siteConfig.priceDivisor);
  const amount = Math.round(displayedPrice / INSTALLMENT_COUNT);
  if (amount <= 0) return null;

  return (
    <p className="mt-1.5 flex min-w-0 items-center justify-between gap-1.5 rounded-lg border border-burgundy/10 bg-burgundy/5 px-1.5 py-1.5 text-xs leading-[18px] text-burgundy sm:px-2" data-card-installments>
      <span className="min-w-0">
        <span className="whitespace-nowrap">{installmentCount} قسط</span>{" "}
        {displayedPrice % INSTALLMENT_COUNT !== 0 && "حدود "}
        <span className="inline-block max-w-full">
          <strong className="whitespace-nowrap font-semibold tabular-nums" data-card-installment-amount>{formatNumber(amount)}</strong>
          {" "}تومانی
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-0.5 border-s border-burgundy/15 ps-1 sm:gap-1 sm:ps-1.5" data-card-installment-providers>
        {INSTALLMENT_PROVIDERS.map((provider) => (
          <InstallmentProviderMark key={provider.code} provider={provider} className="size-4 sm:size-5" />
        ))}
      </span>
    </p>
  );
}
