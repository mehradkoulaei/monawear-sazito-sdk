import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { OrderView } from "@/components/account/order-view";
import { OrderFeedback } from "@/components/account/order-feedback";
import { ErrorState } from "@/components/state";
import { getGeneral, getMyOrder } from "@/lib/sazito/services";
import type { SP } from "@/lib/listing";
import { buildMetadata } from "@/lib/metadata";

export const dynamic = "force-dynamic";
export const metadata: Metadata = buildMetadata({
  title: "جزئیات سفارش",
  description: "مشاهده اقلام، صورت‌حساب و وضعیت پردازش سفارش در پوشاک مونا.",
  path: "/account/orders",
  noIndex: true,
});

export default async function OrderDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SP> }) {
  const { id } = await params;
  const sp = await searchParams;
  const identifier = (Array.isArray(sp.identifier) ? sp.identifier[0] : sp.identifier) ?? "";
  const r = await getMyOrder(id, identifier);
  if (!r || r.error?.status === 401) {
    const next = `/account/orders/${encodeURIComponent(id)}${identifier ? `?identifier=${encodeURIComponent(identifier)}` : ""}`;
    redirect(`/account?next=${encodeURIComponent(next)}`);
  }
  if (r.error) return <ErrorState error={r.error} title="سفارش پیدا نشد" />;
  return (
    <div className="container max-w-3xl py-12">
      <h1 className="mb-8 text-3xl font-bold">جزئیات سفارش</h1>
      <OrderView order={r.data} />
      <Suspense fallback={null}><OrderFeedbackSection orderIdentifier={r.data.orderIdentifier} /></Suspense>
    </div>
  );
}

async function OrderFeedbackSection({ orderIdentifier }: { orderIdentifier: string }) {
  const general = await getGeneral();
  return general.data?.settings?.tajrobe?.enabled ? <OrderFeedback orderIdentifier={orderIdentifier} /> : null;
}
