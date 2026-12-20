"use client";
/* eslint-disable @next/next/no-img-element */
import { useEffect, useMemo, useRef, useState } from "react";
import type { CatalogArticle } from "@/lib/types";
import { getState, type StockState } from "@/lib/stock";

const IMG_CLASS: Record<StockState, string> = {
  available: "",
  partial: "",
  booked: "grayscale opacity-80",
  out: "grayscale contrast-75",
};

export default function ImageLightbox({
  article,
  startIndex,
  onClose,
  fallback,
}: {
  article: CatalogArticle;
  startIndex: number | null;
  onClose: () => void;
  fallback: (sub?: string) => React.ReactNode;
}) {
  const defaultIdx = useMemo(() => {
    let i = article.variants.findIndex((v) => v.stock > 0 && v.imageUrl);
    if (i < 0) i = article.variants.findIndex((v) => v.imageUrl);
    return i < 0 ? null : i;
  }, [article]);

  const [idx, setIdx] = useState<number | null>(startIndex ?? defaultIdx);
  const closeRef = useRef<HTMLButtonElement>(null);
  const chipRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) =>
      e.key === "Escape" && onCloseRef.current();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, []);

  // Mobile: chuna hua colour slide row me beech me aa jaye
  useEffect(() => {
    if (idx === null) return;
    chipRefs.current[idx]?.scrollIntoView({
      inline: "center",
      block: "nearest",
      behavior: "smooth",
    });
  }, [idx]);

  const variant = idx !== null ? article.variants[idx] : undefined;
  const state = variant ? getState(variant) : getState(article);
  const view = variant ?? article;
  const sizes = variant ? variant.sizes.filter((s) => s.stock > 0) : [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${article.name} photos`}
        className="flex max-h-[94vh] w-full max-w-xl flex-col overflow-y-auto rounded-2xl bg-white"
      >
        <div className="relative overflow-hidden bg-neutral-100">
          {variant?.imageUrl ? (
            <img
              src={variant.imageUrl}
              alt={`${article.name} ${variant.colour}`}
              className={`mx-auto max-h-[42vh] w-full object-cover md:object-contain sm:max-h-[62vh] ${IMG_CLASS[state]}`}
            />
          ) : (
            <div
              className={`aspect-square max-h-[42vh] w-full sm:max-h-[62vh] ${IMG_CLASS[state]}`}
            >
              {fallback(variant?.colour)}
            </div>
          )}

          {state === "out" && (
            <div className="absolute left-2 top-2 rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold text-brand shadow">
              OUT OF STOCK
            </div>
          )}

          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute right-2 top-2 grid h-10 w-10 place-items-center rounded-full bg-black/75 text-white shadow hover:bg-black"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        <div className="p-4">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="font-display text-lg font-semibold">
              {article.name}
              {variant ? ` · ${variant.colour}` : ""}
            </h3>
            <span
              className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${
                state === "out"
                  ? "bg-neutral-200 text-neutral-600"
                  : state === "booked"
                    ? "bg-bad/15 text-bad"
                    : "bg-ok/15 text-ok"
              }`}
            >
              {state === "out"
                ? "Out of stock"
                : state === "booked"
                  ? "Fully booked"
                  : `${view.available} pairs left`}
            </span>
          </div>

          <div className="mb-1 mt-3 flex items-center justify-between">
            <p className="text-xs font-medium uppercase tracking-wide text-neutral-500">
              Colours ({article.variants.length})
            </p>
            {article.variants.length > 2 && (
              <span className="text-[11px] text-neutral-400 sm:hidden">
                swipe ← →
              </span>
            )}
          </div>

          {/* Mobile: left-right slide. Desktop (sm+): normal wrap */}
          <div className="-mx-4 flex snap-x snap-mandatory gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0 [&::-webkit-scrollbar]:hidden">
            {article.variants.map((v, i) => {
              const st = getState(v);
              const active = idx === i;
              const tone = active
                ? "border-ink bg-ink text-white"
                : st === "out"
                  ? "border-line bg-neutral-100 text-neutral-400 line-through"
                  : st === "booked"
                    ? "border-line bg-white text-neutral-400"
                    : "border-line bg-white text-ink";
              return (
                <button
                  key={`${v.colour}-${i}`}
                  ref={(el) => {
                    chipRefs.current[i] = el;
                  }}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setIdx(i)}
                  className={`shrink-0 snap-start whitespace-nowrap rounded-full border px-3 py-1.5 text-sm font-medium ${tone}`}
                >
                  {v.colour}
                  {st === "out" ? "" : ` · ${v.available}`}
                  {!v.imageUrl && " · no photo"}
                </button>
              );
            })}
          </div>

          {sizes.length > 0 && (
            <>
              <p className="mb-1 mt-3 text-xs font-medium uppercase tracking-wide text-neutral-500">
                Sizes (pairs left)
              </p>
              <div className="flex flex-wrap gap-1.5">
                {sizes.map((s) => (
                  <span
                    key={s.label}
                    className={`rounded-md border px-2 py-1 text-xs font-medium ${
                      s.available > 0
                        ? "border-ok/40 bg-ok/10 text-ok"
                        : "border-line bg-neutral-100 text-neutral-400"
                    }`}
                  >
                    {s.label} · {s.available}
                  </span>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
