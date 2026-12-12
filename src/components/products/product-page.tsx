import { Suspense } from "react";
import { jsonLd } from "@/lib/seo";
import type { Product } from "@sazito/client-sdk";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { ProductExperience } from "./product-experience";
import { SizeGuideDialog } from "./size-guide";
import { ProductRail } from "./product-rail";
import { RecentlyViewed } from "./recently-viewed";
import { Reviews } from "./reviews";
import { getDynamicForm, getGeneral, getProduct, getSizeGuideHtml, listProducts } from "@/lib/sazito/services";
import { attrValue, splitAttributes, variantAvailable } from "@/lib/product";
import { sanitizeHtml } from "@/lib/sanitize";
import { siteConfig } from "@/config/site";
import { absoluteUrl, toPath } from "@/lib/utils";

export async function ProductPage({ product: routeProduct, productId, path }: { product: Product; productId?: number; path: string }) {
  const formId = routeProduct.dynamicFormId ?? routeProduct.variants?.find((v) => v.dynamicFormId)?.dynamicFormId;
  const related = productId ? listProducts({ similarTo: productId, pageSize: 10 }) : null;
  const general = getGeneral();
  const detail = getProduct(path);
  const sizeGuideHtml = getSizeGuideHtml();
  const form = formId ? await getDynamicForm(formId) : null;
  const cats = routeProduct.categories ?? [];

  return (
    <>
      <Breadcrumbs items={[...cats.map((c) => ({ name: c.name, href: toPath(c.url) })), { name: routeProduct.name }]} />
      <ProductExperience
        product={routeProduct}
        productDetails={detail.then(({ data }) => data)}
        productId={productId}
        path={path}
        form={form?.data ?? null}
        sizeGuide={
          <Suspense fallback={<SizeGuideDialog />}>
            <ProductSizeGuide html={sizeGuideHtml} />
          </Suspense>
        }
        details={
          <Suspense fallback={<ProductDetails product={routeProduct} path={path} />}>
            <ResolvedProductDetails result={detail} fallback={routeProduct} path={path} />
          </Suspense>
        }
        showStockNumber={general.then(({ data }) => !!data?.settings?.showProductStockNumber)}
      />
      {productId && <Suspense fallback={null}>
        <ProductReviews result={general} productId={productId} />
      </Suspense>}
      {related && <Suspense fallback={null}>
        <RelatedProducts result={related} productId={productId} />
      </Suspense>}
      <RecentlyViewed excludeId={productId} />
    </>
  );
}

async function ProductSizeGuide({ html }: { html: Promise<string> }) {
  return <SizeGuideDialog html={await html} />;
}

async function ProductReviews({ result, productId }: { result: ReturnType<typeof getGeneral>; productId: number }) {
  const { data } = await result;
  return data?.settings?.tajrobe?.enabled ? <Reviews productId={productId} /> : null;
}

async function ResolvedProductDetails({ result, fallback, path }: { result: ReturnType<typeof getProduct>; fallback: Product; path: string }) {
  const { data } = await result;
  return <ProductDetails product={data ?? fallback} path={path} />;
}

function ProductDetails({ product, path }: { product: Product; path: string }) {
  const taxonomy = product.taxonomy;
  const features = taxonomy?.features ?? [];
  const categoryPath = taxonomy?.categoryPath ?? "";
  const { description, specs } = splitAttributes(product.attributes);
  const variants = (product.variants ?? []).filter((v) => v.enabled);
  const availableVariants = variants.filter(variantAvailable);
  const cheapest = [...(availableVariants.length ? availableVariants : variants)].sort((a, b) => a.price - b.price)[0];

  const ld = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    image: (product.images ?? []).map((i) => i.url),
    sku: cheapest?.sku,
    description: description ? description.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 300) : undefined,
    category: categoryPath || undefined,
    additionalProperty: features.length ? features.map(({ label, value }) => ({
      "@type": "PropertyValue",
      name: label,
      value,
    })) : undefined,
    offers: cheapest ? {
      "@type": "Offer",
      url: absoluteUrl(path),
      price: cheapest.price / siteConfig.priceDivisor * 10,
      priceCurrency: siteConfig.jsonLdCurrency,
      availability: variantAvailable(cheapest) ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    } : undefined,
  };

  return (
    <>
      {(description || specs.length > 0 || features.length > 0 || categoryPath) && (
        <div className="pdp-details">
          <Accordion type="multiple" defaultValue={description ? ["desc"] : features.length > 0 || categoryPath ? ["taxonomy"] : ["specs"]}>
            {description && <AccordionItem value="desc"><AccordionTrigger>توضیحات محصول</AccordionTrigger><AccordionContent><div className="cms-content text-foreground/80" dangerouslySetInnerHTML={{ __html: sanitizeHtml(description) }} /></AccordionContent></AccordionItem>}
            {(features.length > 0 || categoryPath) && <AccordionItem value="taxonomy"><AccordionTrigger>ویژگی‌ها</AccordionTrigger><AccordionContent>
              {categoryPath && <p className="pdp-taxonomy-path"><span>طبقه‌بندی محصول</span><span>{categoryPath}</span></p>}
              {features.length > 0 && <dl className="pdp-taxonomy-features">
                {features.map(({ label, value }) => <div key={`${label}:${value}`}><dt>{label}</dt><dd>{value}</dd></div>)}
              </dl>}
            </AccordionContent></AccordionItem>}
            {specs.length > 0 && (
              <AccordionItem value="specs"><AccordionTrigger>مشخصات</AccordionTrigger><AccordionContent>
                <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
                  {specs.map((a, i) => <div key={i} className="flex justify-between border-b pb-2"><dt className="text-muted-foreground">{a.name}</dt><dd className="text-foreground">{attrValue(a)}</dd></div>)}
                </dl>
              </AccordionContent></AccordionItem>
            )}
          </Accordion>
        </div>
      )}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(ld) }} />
    </>
  );
}

async function RelatedProducts({ result, productId }: { result: ReturnType<typeof listProducts>; productId?: number }) {
  const { data } = await result;
  return data ? <ProductRail title="محصولات مشابه" products={data.items.filter((product) => product.id !== productId).slice(0, 10)} /> : null;
}
