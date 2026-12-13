import type { Metadata } from "next";
import { CheckoutFlow } from "@/components/checkout/checkout-flow";
import { cookies } from "next/headers";
import { EmptyState } from "@/components/state";
import { COOKIES } from "@/lib/sazito/session";
import { buildMetadata } from "@/lib/metadata";

export const dynamic = "force-dynamic";
export const metadata: Metadata = buildMetadata({
  title: "ثبت و نهایی‌سازی سفارش",
  description: "درگاه امن ثبت اطلاعات، انتخاب روش ارسال و پرداخت سفارش در فروشگاه اینترنتی پوشاک مونا.",
  path: "/checkout",
  noIndex: true,
});

export default async function CheckoutPage() {
  const session = await cookies();

  return (
    <div className="shopping-page container py-8">
      <h1 className="mb-8 text-3xl font-bold">ثبت سفارش</h1>
      {session.get(COOKIES.cart)?.value
        ? <CheckoutFlow loggedIn={!!session.get(COOKIES.auth)?.value} />
        : <EmptyState title="سبد خرید شما خالی است" cta="ادامه خرید" />}
    </div>
  );
}
