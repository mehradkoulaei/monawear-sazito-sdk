import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronLeft, Package, Wallet } from "lucide-react";
import { AuthForms } from "@/components/account/auth-forms";
import { LogoutButton, ProfileForm } from "@/components/account/profile-form";
import { ErrorState } from "@/components/state";
import { getCurrentUser } from "@/lib/sazito/services";
import { buildMetadata } from "@/lib/metadata";

export const dynamic = "force-dynamic";
export const metadata: Metadata = buildMetadata({
  title: "حساب کاربری",
  description: "مدیریت مشخصات فردی، سفارش‌ها و کیف پول در پوشاک مونا.",
  path: "/account",
  noIndex: true,
});

export default async function AccountPage() {
  const result = await getCurrentUser();
  if (result?.error && result.error.status !== 401) {
    return <ErrorState error={result.error} title="دریافت اطلاعات حساب ممکن نشد" retryPath="/account" />;
  }
  const user = result?.data;
  if (!user) {
    return (
      <div className="account-page container py-6 md:py-10">
        <Suspense fallback={null}><AuthForms /></Suspense>
      </div>
    );
  }
  return (
    <div className="account-page container max-w-3xl py-6 md:py-10">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-border/70 pb-5">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold md:text-3xl">حساب کاربری</h1>
          <p className="mt-2 text-sm text-muted-foreground">{[user.firstName, user.lastName].filter(Boolean).join(" ")}{" "}<bdi dir="ltr" className="break-all tabular-nums">{user.mobilePhone || user.email}</bdi></p>
        </div>
        <LogoutButton />
      </div>
      <nav aria-label="حساب کاربری" className="mb-6 grid gap-3 sm:grid-cols-2">
        <Link href="/account/orders" className="flex min-h-14 items-center gap-3 rounded-xl border border-border/70 bg-card p-4 text-sm font-medium hover:border-burgundy/40"><Package size={18} strokeWidth={1.5} className="text-burgundy" aria-hidden="true" />سفارش‌های من<ChevronLeft size={18} strokeWidth={1.5} className="ms-auto text-muted-foreground" aria-hidden="true" /></Link>
        <Link href="/account/wallet" className="flex min-h-14 items-center gap-3 rounded-xl border border-border/70 bg-card p-4 text-sm font-medium hover:border-burgundy/40"><Wallet size={18} strokeWidth={1.5} className="text-burgundy" aria-hidden="true" />کیف پول<ChevronLeft size={18} strokeWidth={1.5} className="ms-auto text-muted-foreground" aria-hidden="true" /></Link>
      </nav>
      <div className="rounded-2xl border border-border/70 bg-card p-5 [&_input]:rounded-lg">
        <h2 className="mb-4 text-lg font-semibold">اطلاعات حساب</h2>
        <ProfileForm user={user} />
      </div>
    </div>
  );
}
