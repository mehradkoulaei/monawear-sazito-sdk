"use client";

import Link from "next/link";
import type { MouseEvent } from "react";
import { formatNumber } from "@/lib/utils";

/* Keyline Icons stroke drawings (https://keylineicons.com/).
MIT License

Copyright (c) 2026 Keyline Icons

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/

const iconPaths = {
  home: "M20.2928 9.4009L13.2928 3.4703C12.5468 2.8383 11.4532 2.8383 10.7072 3.4703L3.7072 9.4009C3.2586 9.7809 3 10.339 3 10.9268L3 19C3 20.1046 3.8954 21 5 21L19 21C20.1046 21 21 20.1046 21 19L21 10.9268C21 10.339 20.7414 9.7809 20.2928 9.4009ZM9 21V14H15V21",
  categories: "M6 3H18C19.65685 3 21 4.34315 21 6V18C21 19.65685 19.65685 21 18 21H6C4.34315 21 3 19.65685 3 18V6C3 4.34315 4.34315 3 6 3ZM12 3V21M3 12H21",
  search: "M17 10C17 13.866 13.866 17 10 17C6.13401 17 3 13.866 3 10C3 6.13401 6.13401 3 10 3C13.866 3 17 6.13401 17 10ZM15 15L21 21",
  cart: "M4.0572 7H19.9428M15 11C15 12.6569 13.6569 14 12 14C10.3431 14 9 12.6569 9 11M6.1 4.2C6.66656 3.44458 7.55573 3 8.5 3H15.5C16.4443 3 17.3334 3.44458 17.9 4.2L19.8 6.73333C19.9298 6.90643 20 7.11696 20 7.33333V18C20 19.6569 18.6569 21 17 21H7C5.34315 21 4 19.6569 4 18V7.33333C4 7.11696 4.07018 6.90643 4.2 6.73333L6.1 4.2Z",
  account: "M11 13H13C16.3137 13 19 15.6863 19 19V20C19 20.5523 18.5523 21 18 21H6C5.44772 21 5 20.5523 5 20V19C5 15.6863 7.68629 13 11 13ZM12 3C13.6569 3 15 4.34315 15 6C15 7.65685 13.6569 9 12 9C10.3431 9 9 7.65685 9 6C9 4.34315 10.3431 3 12 3Z",
} as const;

function DockIcon({ name }: { name: keyof typeof iconPaths }) {
  return (
    <svg aria-hidden="true" focusable="false" width="26" height="26" viewBox="0 0 24 24"
      fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={iconPaths[name]} />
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
