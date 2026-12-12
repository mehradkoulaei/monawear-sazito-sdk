import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ProductGrid, ProductGridSkeleton } from "@/components/products/product-grid";
import { Pagination } from "@/components/products/pagination";
import { jsonLd } from "@/lib/seo";
import type { Metadata } from "next";
import { HeroSlider } from "@/components/home/hero-slider";
import { CategoryTiles, Faq, ShopTheLook, TrustStrip } from "@/components/home/sections";
import { ProductRail } from "@/components/products/product-rail";
import { RecentlyViewed } from "@/components/products/recently-viewed";
import { getCategories, listProducts } from "@/lib/sazito/services";
import { siteConfig } from "@/config/site";
import { buildMetadata } from "@/lib/metadata";
import { buildQuery, parseListing, type SP } from "@/lib/listing";

export const revalidate = 120;
export const metadata: Metadata = buildMetadata({
  title: `${siteConfig.name} | ${siteConfig.tagline}`,
  description: "فروشگاه آنلاین پوشاک مونا؛ خرید جدیدترین مدل‌های بادی، لباس خواب، ست‌های راحتی و فانتزی زنانه با تضمین کیفیت و ارسال سریع به سراسر کشور.",
  path: "/",
  absoluteTitle: true,
  images: [
    {
      url: "/images/brand/v2/mona-hero-studio-1440.webp",
      width: 1440,
      height: 1080,
      alt: `${siteConfig.name} - ${siteConfig.tagline}`,
      type: "image/webp",
    },
  ],
});

const NEW_ARRIVALS_PAGE_SIZE = 8;
const NEW_ARRIVALS_ID = "new-arrivals";

async function NewArrivals({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const requestedPage = parseListing(sp).page;
  const page = Number.isSafeInteger(requestedPage) ? requestedPage : 1;
  const fresh = await listProducts({ sort: "newest", page, pageSize: NEW_ARRIVALS_PAGE_SIZE });

  if (fresh.error) {
    return (
      <div className="rounded-lg border bg-card p-6 text-sm text-muted-foreground">
        <p role="status">دریافت محصولات ممکن نشد. لطفاً کمی بعد دوباره تلاش کنید.</p>
        {page > 1 && (
          <Link className="mt-3 inline-block font-medium text-burgundy underline" href={`/${buildQuery(sp, { page: undefined })}#${NEW_ARRIVALS_ID}`}>
            بازگشت به صفحهٔ اول محصولات
          </Link>
        )}
      </div>
    );
  }

  const { items, total } = fresh.data;
  const lastPage = Math.max(1, Math.ceil(total / NEW_ARRIVALS_PAGE_SIZE));
  if (page > lastPage) {
    redirect(`/${buildQuery(sp, { page: lastPage > 1 ? String(lastPage) : undefined })}#${NEW_ARRIVALS_ID}`);
  }

  if (!items.length) {
    return <p className="rounded-lg border bg-card p-6 text-sm text-muted-foreground">فعلاً محصولی برای نمایش وجود ندارد.</p>;
  }

  return (
    <>
      <ProductGrid products={items} deferPhotos showDiscount showInstallments />
      <Pagination page={page} total={total} pageSize={NEW_ARRIVALS_PAGE_SIZE} basePath="/" sp={sp} anchor={NEW_ARRIVALS_ID} />
    </>
  );
}

async function HomeCollections({ searchParams }: { searchParams: Promise<SP> }) {
  const [cats, best, disc] = await Promise.all([
    getCategories(),
    listProducts({ sort: "best-selling", pageSize: 10 }),
    listProducts({ discountedOnly: true, pageSize: 10 }),
  ]);

  return (
    <>
      <CategoryTiles nodes={cats.data?.tree?.treeStructure?.nodes ?? []} />
      <ProductRail eyebrow="محبوب" title="پرفروش‌ها" href="/search?sort=best-selling" products={best.data?.items ?? []} showInstallments />
      <ProductRail eyebrow="فرصت ویژه" title="محصولات تخفیف‌دار" href="/search?discounted=1" products={disc.data?.items ?? []} showInstallments />
      <section id={NEW_ARRIVALS_ID} className="container section-space scroll-mt-32 lg:scroll-mt-52" aria-labelledby="new-arrivals-title">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h2 id="new-arrivals-title" className="text-balance text-2xl font-semibold md:text-3xl">جدیدترین محصولات</h2>
          <Link
            href="/search?sort=newest"
            className="rounded-md px-3 py-2 text-sm font-medium text-burgundy hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-safe:active:scale-[0.98]"
          >
            مشاهدهٔ همهٔ تازه‌ها
          </Link>
        </div>
        <Suspense fallback={<ProductGridSkeleton count={NEW_ARRIVALS_PAGE_SIZE} />}>
          <NewArrivals searchParams={searchParams} />
        </Suspense>
      </section>
      <ShopTheLook />

    </>
  );
}

/** Stream the catalog independently so a slow commerce API cannot delay the hero. */
export default function HomePage({ searchParams }: { searchParams: Promise<SP> }) {
  return <><HeroSlider /><TrustStrip /><Suspense fallback={<div className="container section-space" aria-label="در حال دریافت محصولات"><ProductGridSkeleton count={4} /></div>}><HomeCollections searchParams={searchParams} /></Suspense><Faq /><RecentlyViewed showInstallments />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd([
        { "@context": "https://schema.org", "@type": "Organization", "@id": `${siteConfig.url}/#organization`, name: siteConfig.name, alternateName: siteConfig.nameEn, url: siteConfig.url, logo: `${siteConfig.url}/images/brand/mona-logo.png` },
        { "@context": "https://schema.org", "@type": "WebSite", name: siteConfig.name, url: siteConfig.url, inLanguage: "fa-IR" },
        { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: siteConfig.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) },
      ]) }} /></>;
}
