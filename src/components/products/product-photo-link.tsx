"use client";

import { useRef, type ReactNode } from "react";
import Link from "next/link";
import { startProductTransition } from "@/lib/product-transition";

export function ProductPhotoLink({ href, label, children }: { href: string; label: string; children: ReactNode }) {
  const ref = useRef<HTMLAnchorElement>(null);
  return (
    <Link href={href} ref={ref} className="block" aria-label={label}
      data-product-card-link onNavigate={() => startProductTransition(ref.current)}>
      {children}
    </Link>
  );
}
