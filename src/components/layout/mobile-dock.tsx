"use client";

import Link from "next/link";
import type { MouseEvent } from "react";
import { keylinePaths } from "@/lib/keyline-icons";
import { formatNumber } from "@/lib/utils";

function DockIcon({ name }: { name: keyof typeof keylinePaths }) {
  return (
    <svg aria-hidden="true" focusable="false" width="26" height="26" viewBox="0 0 24 24"
      fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={keylinePaths[name]} />
    </svg>
  );
}

function animateIcon(event: MouseEvent<HTMLElement>) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const action = (event.target as Element).closest(".mobile-dock-item");
  const icon = action?.querySelector("svg");
  if (!icon || typeof icon.animate !== "function") return;

  for (const running of icon.getAnimations()) running.cancel();
  icon.animate([
    { transform: "translateY(1px) scale(.87)" },
    { transform: "translateY(-2px) scale(1.07)", offset: .58 },
    { transform: "translateY(0) scale(1)" },
  ], { duration: 190, easing: "cubic-bezier(.22,1,.36,1)" });
}

interface Props {
  pathname: string;
  count: number;
  menuOpen: boolean;
  searchOpen: boolean;
  cartOpen: boolean;
  openMenu: () => void;
  openSearch: () => void;
  openCart: () => void;
}

export function MobileDock({ pathname, count, menuOpen, searchOpen, cartOpen, openMenu, openSearch, openCart }: Props) {
  return (
    <nav className="mobile-dock" aria-label="دسترسی سریع موبایل" onClickCapture={animateIcon}>
      <Link href="/" className="mobile-dock-item" aria-current={pathname === "/" ? "page" : undefined}>
        <span className="mobile-dock-icon"><DockIcon name="home" /></span>
        <span>خانه</span>
      </Link>
      <button type="button" className="mobile-dock-item mobile-dock-categories" onClick={openMenu}
        aria-haspopup="dialog" aria-expanded={menuOpen} data-active={menuOpen || pathname.startsWith("/category") || undefined}>
        <span className="mobile-dock-icon"><DockIcon name="categories" /></span>
        <span>دسته‌بندی‌ها</span>
      </button>
      <button type="button" className="mobile-dock-item" onClick={openSearch}
        aria-haspopup="dialog" aria-expanded={searchOpen} data-active={searchOpen || pathname === "/search" || undefined}>
        <span className="mobile-dock-icon"><DockIcon name="search" /></span>
        <span>جستجو</span>
      </button>
      <button type="button" className="mobile-dock-item" onClick={openCart}
        aria-haspopup="dialog" aria-expanded={cartOpen}
        aria-label={count > 0 ? `سبد خرید (${formatNumber(count)} کالا)` : undefined}
        data-active={cartOpen || count > 0 || undefined}>
        <span className="mobile-dock-icon">
          <DockIcon name="cart" />
          {count > 0 && <span className="mobile-dock-badge" aria-hidden="true">{formatNumber(count)}</span>}
        </span>
        <span>سبد خرید</span>
      </button>
      <Link href="/account" className="mobile-dock-item"
        aria-current={pathname.startsWith("/account") ? "page" : undefined}>
        <span className="mobile-dock-icon"><DockIcon name="account" /></span>
        <span>حساب من</span>
      </Link>
    </nav>
  );
}
