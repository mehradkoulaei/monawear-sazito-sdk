"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";

const PhotoAvailability = createContext(true);

export function useProductPhotosAvailable() {
  return useContext(PhotoAvailability);
}

/** Keep whole below-fold sections out of the browser's broad native lazy-load window. */
export function DeferredProductPhotos({ className, children }: { className: string; children: ReactNode }) {
  const section = useRef<HTMLDivElement>(null);
  const [available, setAvailable] = useState(false);

  useEffect(() => {
    const element = section.current;
    if (!element) return;
    if (typeof IntersectionObserver === "undefined") {
      const id = requestAnimationFrame(() => setAvailable(true));
      return () => cancelAnimationFrame(id);
    }

    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      setAvailable(true);
    }, { rootMargin: "320px 0px" });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <PhotoAvailability.Provider value={available}>
      <div ref={section} className={className}>{children}</div>
    </PhotoAvailability.Provider>
  );
}
