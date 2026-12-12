import Image from "next/image";
import { cn } from "@/lib/utils";

export const INSTALLMENT_PROVIDERS = [
  { code: "snapppayment", name: "اسنپ‌پی", image: "snapppay-mark.svg", tile: "bg-[#007dfa]", mark: "size-full" },
  { code: "torobpaypayment", name: "ترب‌پی", image: "torobpay.svg", tile: "bg-[#edf9e6]", mark: "size-[85%]" },
  { code: "digipaypayment", name: "دیجی‌پی", image: "digipay-mark.svg", tile: "bg-[#1159fc]", mark: "size-full" },
] as const;

export function InstallmentProviderMark({ provider, className }: {
  provider: (typeof INSTALLMENT_PROVIDERS)[number];
  className: string;
}) {
  return (
    <span title={provider.name} className={cn("grid shrink-0 place-items-center overflow-hidden rounded-[22%]", provider.tile, className)}>
      <Image
        src={`/images/installment-stories/${provider.image}`}
        alt={provider.name}
        width={44}
        height={44}
        unoptimized
        className={cn("object-contain", provider.mark)}
      />
    </span>
  );
}
