import { siteConfig } from "@/config/site";

export const STORIES = [
  {
    id: "size-guide",
    title: "راهنمای سایز",
    cover: "/images/size-story/cover.webp",
    href: "/size-guide",
    cta: "مشاهده راهنمای سایزبندی و انتخاب سایز 📏",
    slides: [
      { src: "/images/size-story/slide-1.webp", alt: "روش اندازه‌گیری دور سینه، کمر و باسن با متر خیاطی؛ متر را صاف و بدون فشار نگه دارید." },
      { src: "/images/size-story/slide-2.webp", alt: "جدول اندازه‌های سایز ۳۶ تا ۵۰ مونا؛ اندازه‌های خود را با جدول و اطلاعات همان محصول مقایسه کنید." },
      { src: "/images/size-story/slide-3.webp", alt: "راهنمای فری سایز، L، XL و بیگ سایز؛ فیت هر مدل ممکن است متفاوت باشد، توضیحات همان محصول را بررسی کنید." },
      { src: "/images/size-story/slide-4.webp", alt: "راهنمای انتخاب بین دو سایز و تفاوت اندازهٔ بالاتنه و پایین‌تنه؛ پیش از خرید جدول همان مدل را بررسی کنید." },
      { src: "/images/size-story/slide-5.webp", alt: "چک‌لیست پیش از خرید: اندازه‌گیری بدن، مقایسه با جدول، بررسی سایز همان محصول و انتخاب بین دو سایز." },
    ],
  },
  {
    id: "snapppay",
    title: "اسنپ‌پی",
    cover: "/images/installment-stories/snapppay.svg",
    href: siteConfig.installmentGuidePath,
    cta: "مشاهده راهنمای خرید قسطی",
    slides: [{ src: "/images/installment-stories/snapppay.webp", alt: "راهنمای تصویری خرید قسطی از مونا با اسنپ‌پی" }],
  },
  {
    id: "torobpay",
    title: "ترب‌پی",
    cover: "/images/installment-stories/torobpay.svg",
    href: siteConfig.installmentGuidePath,
    cta: "مشاهده راهنمای خرید قسطی",
    slides: [{ src: "/images/installment-stories/torobpay.webp", alt: "راهنمای تصویری خرید قسطی از مونا با ترب‌پی" }],
  },
  {
    id: "digipay",
    title: "دیجی‌پی",
    cover: "/images/installment-stories/digipay.png",
    href: siteConfig.installmentGuidePath,
    cta: "مشاهده راهنمای خرید قسطی",
    slides: [{ src: "/images/installment-stories/digipay.webp", alt: "راهنمای تصویری خرید قسطی از مونا با دیجی‌پی" }],
  },
] as const;

export type StoryId = (typeof STORIES)[number]["id"];
export type StoryProgress = Partial<Record<StoryId, boolean[]>>;
