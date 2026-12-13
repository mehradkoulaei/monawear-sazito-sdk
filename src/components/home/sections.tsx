import Link from "next/link";
import { BannerImage } from "./banner-image";
import { ArrowLeft, Headset, Ruler, ShieldCheck, Truck } from "lucide-react";
import type { CategoryTreeNode } from "@sazito/client-sdk";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { ProductRail } from "@/components/products/product-rail";
import { listProducts } from "@/lib/sazito/services";
import { siteConfig } from "@/config/site";
import { toPath } from "@/lib/utils";

/** Real menu routes when available; editorial collection links remain usable during an API outage. */
function categoryHref(nodes: CategoryTreeNode[], id: number, name: string): string | undefined {
  for (const node of nodes) {
    if ((node.entityId === id || node.entity?.name === name) && node.entity?.url) return toPath(node.entity.url);
    const nested = categoryHref(node.children ?? [], id, name);
    if (nested) return nested;
  }
}

/** Original v2 collection artwork, titles and descriptions; not a replacement product catalog. */
export function CategoryTiles({ nodes }: { nodes: CategoryTreeNode[] }) {
  return (
    <section className="container section-space original-collections" aria-label="مجموعه‌های مونا">
      <div className="section-heading">
        <div>
          <p className="editorial-kicker" dir="ltr">THE MONA COLLECTION</p>
          <h2 className="text-wrap-balance">مجموعه‌های مونا</h2>
          <p className="section-description text-wrap-pretty">انتخاب مدل بر اساس استایل و راحتی؛ از بادی‌های فرم‌دهنده تا ست‌های خواب ساتن.</p>
        </div>
        <Link
          href="/search"
          className="section-link hidden sm:inline-flex items-center gap-1.5 group/link"
        >
          <span>مشاهدهٔ همهٔ دسته‌بندی‌ها</span>
          <ArrowLeft size={15} strokeWidth={1.5} className="transition-transform duration-200 group-hover/link:-translate-x-1" />
        </Link>
      </div>
      <div className="category-grid">
        {siteConfig.collections.map((collection) => {
          const href = categoryHref(nodes, collection.categoryId, collection.name) ?? `/search?q=${encodeURIComponent(collection.name)}`;
          return (
            <Link
              key={collection.categoryId}
              href={href}
              className="category-tile group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              <div className="category-art">
                <BannerImage
                  src={collection.image}
                  alt={`تصویر تبلیغاتی مجموعهٔ ${collection.name} پوشاک مونا`}
                  sizes="(max-width: 767px) calc((100vw - 66px) / 2), (max-width: 1023px) calc((100vw - 120px) / 4), (max-width: 1319px) calc((100vw - 154px) / 4), 292px"
                />
              </div>
              <div className="category-label">
                <div className="category-label-text">
                  <h3 className="truncate">{collection.name}</h3>
                  <p className="line-clamp-1">{collection.text}</p>
                </div>
                <span className="collection-arrow" aria-hidden="true">
                  <ArrowLeft size={16} strokeWidth={1.5} />
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

/** Shop the Look: only renders when real product IDs are configured. */
export async function ShopTheLook() {
  const ids = siteConfig.shopTheLook.productIds as readonly number[];
  if (!ids.length) return null;
  const r = await listProducts({ pinnedIds: [...ids], pageSize: ids.length });
  if (!r.data?.items.length) return null;
  return <ProductRail title={siteConfig.shopTheLook.title} eyebrow="Shop the Look" products={r.data.items} showInstallments />;
}

const ICONS = { shield: ShieldCheck, truck: Truck, ruler: Ruler, headset: Headset } as const;
export function TrustStrip() {
  return (
    <section className="container trust-strip" aria-label="خدمات فروشگاه مونا">
      <ul className="grid grid-cols-2 gap-x-4 gap-y-6 rounded-2xl border border-border bg-background p-4 md:grid-cols-4 md:p-6">
        {siteConfig.trust.map((t) => {
          const Icon = ICONS[t.icon as keyof typeof ICONS];
          return (
            <li key={t.title} className="flex min-w-0 flex-col items-start gap-2 lg:flex-row lg:items-center lg:gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-border text-burgundy" aria-hidden="true">
                <Icon size={20} strokeWidth={1.5} />
              </span>
              <div className="min-w-0">
                <p className="title-4 text-foreground">{t.title}</p>
                <p className="caption-5 mt-1 text-muted-foreground">{t.text}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function Faq() {
  return (
    <section className="container section-space faq-section" aria-label="سؤالات متداول"><div><p className="editorial-kicker" dir="ltr">HERE TO HELP</p><h2 className="mb-4 text-2xl font-bold">قبل از انتخاب، بیشتر بدانید</h2><p className="mb-5 text-sm leading-8 text-muted-foreground">پاسخ چند سؤال درباره انتخاب سایز و پیگیری خرید.</p><Link href="/order-tracking" className="section-link">پیگیری سفارش <ArrowLeft size={16} /></Link></div><div>
      
      <Accordion type="single" collapsible>
        {siteConfig.faq.map((f, i) => (
          <AccordionItem key={i} value={`f${i}`}><AccordionTrigger>{f.q}</AccordionTrigger><AccordionContent>{f.a}</AccordionContent></AccordionItem>
        ))}
      </Accordion></div>
    </section>
  );
}
