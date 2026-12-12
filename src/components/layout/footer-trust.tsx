import type { ReactNode } from "react";
import Image from "next/image";
import { INSTALLMENT_PROVIDERS, InstallmentProviderMark } from "@/components/checkout/installment-provider-mark";
import { PaymentGatewayMark } from "@/components/checkout/payment-gateway-mark";
import { siteConfig } from "@/config/site";

interface TrustItem {
  name: string;
  description: string;
  href: string;
  label: string;
  mark: ReactNode;
}

const installmentLinks = {
  snapppayment: "https://app.snapppay.ir/merchant-detail?merchant_name=mona-wear&referrer=MAIN&section=Search_Suggestion_Page",
  torobpaypayment: "https://torobpay.com/shop/339356",
  digipaypayment: siteConfig.installmentGuidePath,
};

function TrustLogo({ name }: { name: "enamad" | "torob" | "emalls" | "zarehbin" }) {
  return (
    <span className="grid size-11 place-items-center rounded-xl border border-border/70 bg-white">
      <Image src={`/images/trust/${name}.webp`} alt="" width={36} height={36} unoptimized loading="lazy" className="size-9 object-contain" />
    </span>
  );
}

const trustItems: TrustItem[] = [
  {
    name: "اینماد",
    description: "نماد اعتماد",
    href: "https://trustseal.enamad.ir/?id=691725&Code=ZaaDy9owIIHG6ay1iEYL469vTN3vgx8B",
    label: "مشاهده نماد اعتماد الکترونیکی فروشگاه",
    mark: <TrustLogo name="enamad" />,
  },
  {
    name: "زیبال",
    description: "درگاه پرداخت",
    href: "https://gateway.zibal.ir/trustMe/monawear.ir",
    label: "مشاهده تأییدیه درگاه پرداخت زیبال",
    mark: <PaymentGatewayMark gateway="zibal" />,
  },
  ...INSTALLMENT_PROVIDERS.map((provider) => ({
    name: provider.name,
    description: "خرید اقساطی",
    href: installmentLinks[provider.code],
    label: `خرید اقساطی با ${provider.name}`,
    mark: <InstallmentProviderMark provider={provider} className="size-11 rounded-xl" />,
  })),
  {
    name: "زرین‌پال",
    description: "درگاه پرداخت",
    href: "https://www.zarinpal.com/trustPage/monawear.ir",
    label: "مشاهده تأییدیه درگاه پرداخت زرین‌پال",
    mark: <PaymentGatewayMark gateway="zarinpal" />,
  },
  {
    name: "ترب",
    description: "محصولات مونا",
    href: "https://torob.com/shop/339356/پوشاک-مونا/محصولات/",
    label: "مشاهده محصولات مونا در ترب",
    mark: <TrustLogo name="torob" />,
  },
  {
    name: "ایمالز",
    description: "فروشگاه مونا",
    href: "https://emalls.ir/Shop/75262/",
    label: "مشاهده فروشگاه مونا در ایمالز",
    mark: <TrustLogo name="emalls" />,
  },
  {
    name: "ذره‌بین",
    description: "فروشگاه مونا",
    href: "https://www.zarehbin.com/store-details/پوشاک-مونا/134387",
    label: "مشاهده فروشگاه مونا در ذره‌بین",
    mark: <TrustLogo name="zarehbin" />,
  },
];

export function FooterTrust() {
  return (
    <section className="footer-trust border-t border-border/70 bg-white py-6 md:py-8" aria-labelledby="footer-trust-title">
      <div className="container">
        <h3 id="footer-trust-title" className="mb-3 text-sm font-semibold text-foreground">
          نمادهای اعتماد و درگاه‌های پرداخت
        </h3>
        <ul className="grid grid-cols-3 gap-2 sm:gap-3 lg:grid-cols-9">
          {trustItems.map((item) => (
            <li key={item.name} className="min-w-0">
              <a
                href={item.href}
                target="_blank"
                rel={item.href.startsWith("/") ? "noopener noreferrer" : "external nofollow noopener noreferrer"}
                aria-label={item.label}
                className="flex h-full flex-col items-center gap-2 rounded-xl border border-border/70 px-2 py-3 text-center hover:border-burgundy/40 hover:bg-secondary/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-burgundy"
              >
                <span aria-hidden="true">{item.mark}</span>
                <span className="flex flex-col gap-0.5">
                  <span className="text-xs font-semibold leading-5 text-foreground">{item.name}</span>
                  <span className="text-[11px] leading-4 text-muted-foreground">{item.description}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
