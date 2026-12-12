import { ProductGridSkeleton } from "@/components/products/product-grid";
export default function Loading() {
  return <div className="container py-10" data-store-route-loading><p role="status" className="mb-4 text-sm text-muted-foreground">در حال بارگذاری صفحه…</p><div className="mb-8 h-8 w-48 animate-pulse bg-muted" /><ProductGridSkeleton /></div>;
}
