"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import dynamic from "next/dynamic";
import { STORIES, type StoryId, type StoryProgress } from "./story-data";

const StoryViewer = dynamic(() => import("./story-viewer").then((module) => module.StoryViewer));
const STORAGE_KEY = "mw-stories-progress-v5";
const SIZE_GUIDE_KEYS = ["mw-size-guide-story-progress-v4", "mona-size-story-seen-v1"];
const CIRCUMFERENCE = 2 * Math.PI * 24;

function readProgress(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}

export function StoryRail() {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [seen, setSeen] = useState<StoryProgress | null>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const stored = readProgress(STORAGE_KEY);
    const map = stored && typeof stored === "object" ? stored as Partial<Record<StoryId, unknown>> : {};
    const legacy = SIZE_GUIDE_KEYS.map(readProgress).find(Array.isArray);
    setSeen(Object.fromEntries(STORIES.map(({ id, slides }) => {
      const progress = map[id] ?? (id === "size-guide" ? legacy : null);
      return [id, slides.map((_, i) => {
        const value = Array.isArray(progress) ? progress[i] : null;
        return value === true || value === 1 || value === "1";
      })];
    })));
  }, []);

  useEffect(() => {
    if (!seen) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seen));
    } catch {
      /* Viewing remains available without storage. */
    }
  }, [seen]);

  const markViewed = useCallback((id: StoryId, index: number) => {
    setSeen((prev) => {
      const progress = prev?.[id];
      if (progress?.[index]) return prev;
      const story = STORIES.find((item) => item.id === id);
      if (!story) return prev;
      return { ...prev, [id]: story.slides.map((_, i) => i === index || !!progress?.[i]) };
    });
  }, []);

  return (
    <section className="container mona-story-rail py-3" aria-labelledby="mona-stories-title" lang="fa" dir="rtl">
      <div className="rounded-2xl border border-border bg-background px-3 py-2 md:flex md:items-center md:justify-center md:gap-8 md:px-6">
        <h2 id="mona-stories-title" className="text-center text-sm font-semibold text-foreground md:text-base">استوری‌های مونا</h2>
        <ul>
          {STORIES.map(({ id, title, cover, slides }, index) => {
            const viewed = seen?.[id]?.filter(Boolean).length ?? 0;
            const complete = viewed === slides.length;
            const partial = viewed > 0 && !complete;
            return (
              <li key={id}>
                <button
                  type="button"
                  className={`mona-story-bubble ${complete ? "is-complete" : partial ? "is-partial" : ""}`}
                  data-viewed={viewed}
                  aria-label={`استوری ${title}${complete ? "، دیده‌شده؛ مشاهده مجدد" : partial ? `، ${viewed} از ${slides.length} بخش دیده‌شده` : "، دیده‌نشده"}`}
                  aria-haspopup="dialog"
                  aria-expanded={activeIndex === index}
                  onClick={(event) => {
                    trigger.current = event.currentTarget;
                    setActiveIndex(index);
                  }}
                >
                  <span className="mona-story-ring-wrap">
                    <svg viewBox="0 0 54 54" className="mona-story-ring-svg" aria-hidden="true">
                      <circle cx="27" cy="27" r="24" className="mona-story-ring-track" />
                      <circle
                        cx="27"
                        cy="27"
                        r="24"
                        className="mona-story-thumb-progress"
                        style={{
                          strokeDasharray: CIRCUMFERENCE,
                          strokeDashoffset: partial ? CIRCUMFERENCE * (1 - viewed / slides.length) : CIRCUMFERENCE,
                        }}
                      />
                    </svg>
                    <span className="mona-story-thumb-img-wrap">
                      <Image src={cover} alt="" width={48} height={48} className="mona-story-thumb-image" />
                    </span>
                  </span>
                  <span className="mona-story-label">{title}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      {activeIndex !== null && (
        <StoryViewer
          initialStoryIndex={activeIndex}
          seen={seen}
          markViewed={markViewed}
          triggerRef={trigger}
          onClose={() => setActiveIndex(null)}
        />
      )}
    </section>
  );
}
