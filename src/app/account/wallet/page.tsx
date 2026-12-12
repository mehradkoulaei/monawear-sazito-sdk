import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { EmptyState, ErrorState } from "@/components/state";
import { getMyWallet } from "@/lib/sazito/services";
import { formatDate, formatPrice } from "@/lib/utils";
import { buildMetadata } from "@/lib/metadata";

export const dynamic = "force-dynamic";
export const metadata: Metadata = buildMetadata({
  title: "کیف پول",
  description: "مشاهده موجودی کیف پول و گردش مالی در پوشاک مونا.",
  path: "/account/wallet",
  noIndex: true,
});

export default async function WalletPage() {
  const w = await getMyWallet();
  if (!w) redirect("/account?next=/account/wallet");
  const balance = await w.balance;
  if (balance.error?.status === 401) redirect("/account?next=/account/wallet");
  if (balance.error) return <ErrorState error={balance.error} />;
  if (!balance.data.enabled) return <div className="container"><EmptyState title="کیف پول در این فروشگاه فعال نیست" href="/account" cta="بازگشت به حساب" /></div>;
  return (
    <div className="container max-w-3xl py-12">
      <h1 className="mb-8 text-3xl font-bold">کیف پول</h1>
      <div className="mb-8 border bg-card p-6"><p className="text-sm text-muted-foreground">موجودی</p><p className="text-3xl font-bold">{formatPrice(balance.data.balance)}</p></div>
      <h2 className="mb-3 font-semibold">تراکنش‌ها</h2>
      <Suspense fallback={<p role="status" className="text-sm text-muted-foreground">در حال دریافت تراکنش‌ها…</p>}>
        <Transactions result={w.transactions} />
      </Suspense>
    </div>
  );
}

async function Transactions({ result }: { result: NonNullable<Awaited<ReturnType<typeof getMyWallet>>>["transactions"] }) {
  const { data, error } = await result;
  if (error) return <ErrorState error={error} title="دریافت تراکنش‌ها ممکن نشد" retryPath="/account/wallet" />;
  if (!data.transactions.length) return <p className="text-sm text-muted-foreground">تراکنشی ثبت نشده است.</p>;
  return <ul className="divide-y border bg-card">{data.transactions.map((t) => <li key={t.id} className="flex justify-between p-4 text-sm"><span>{formatDate(t.createdAt)}</span><span>{formatPrice(t.amount)}</span></li>)}</ul>;
}
