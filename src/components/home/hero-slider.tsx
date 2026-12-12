import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BannerImage } from "./banner-image";
import { siteConfig } from "@/config/site";

/** One static campaign banner; no carousel controls or rotation. */
export function HeroSlider() {
  const hero = siteConfig.homeHero;
  return (
    <section className="container py-4 md:py-8" aria-labelledby="home-hero-title">
      <div
        id="hero-mona-collection"
        className="grid rounded-2xl border border-border bg-background p-2 md:grid-cols-2 md:p-3 lg:grid-cols-[5fr_7fr]"
      >
        <div className="flex min-w-0 flex-col items-start justify-center p-4 sm:p-6 md:p-8 xl:p-12">
          <p className="text-sm font-medium text-burgundy">{hero.eyebrow}</p>
          <h1 id="home-hero-title" className="mt-3 max-w-2xl text-balance text-3xl font-semibold lg:text-4xl xl:text-5xl">
            {hero.title} <span className="block pt-1 text-burgundy">{hero.subtitle}</span>
          </h1>
          <p className="mt-4 max-w-sm text-pretty text-sm text-muted-foreground lg:text-base">{hero.text}</p>
          <Button asChild variant="burgundy" size="lg" className="mt-4 rounded-md px-4 py-2 motion-reduce:transition-none md:mt-6">
            <Link href={hero.href}>
              {hero.cta}
              <ArrowLeft size={18} strokeWidth={1.5} aria-hidden="true" className="mona-forward-icon" />
            </Link>
          </Button>
        </div>
        <div className="hero-art relative order-first aspect-[8/5] min-w-0 overflow-hidden rounded-lg bg-background md:order-none md:aspect-auto md:rounded-sm lg:aspect-[3/2]">
          <BannerImage
            src={hero.image}
            alt={hero.alt}
            priority
            sizes="(max-width: 767px) calc(100vw - 28px), (max-width: 1023px) 50vw, (max-width: 1319px) 56vw, 740px"
          />
        </div>
      </div>
    </section>
  );
}
