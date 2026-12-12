export default function AccountLoading() {
  return (
    <div className="container max-w-3xl py-12">
      <p role="status" className="mb-6 text-sm font-medium text-muted-foreground">در حال بارگذاری حساب کاربری…</p>
      <div aria-hidden="true" className="grid gap-3">
        <div className="h-12 w-44 rounded-lg bg-muted" />
        <div className="h-24 rounded-xl border border-border/70 bg-card" />
        <div className="h-24 rounded-xl border border-border/70 bg-card" />
      </div>
    </div>
  );
}
