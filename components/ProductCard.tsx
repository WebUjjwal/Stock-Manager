"use client";
/* eslint-disable @next/next/no-img-element */
import { useEffect, useMemo, useRef, useState } from "react";
import type { CatalogArticle } from "@/lib/types";
import { getState } from "@/lib/stock";

import ImageLightbox from "./ImageLightbox";

const IMG_CLASS = {
  available: "",
  partial: "",
  booked: "grayscale opacity-80",
  out: "grayscale contrast-75",
} as const;

type View = { stock: number; ordered: number; available: number };

function Badge({ v }: { v: View }) {
  const state = getState(v);
  if (state === "partial") {
    return (
      <div className="flex overflow-hidden rounded-full text-xs font-semibold text-white shadow">
        <span className="bg-warn px-2.5 py-1">{v.ordered} Ordered</span>
        <span className="bg-ok px-2.5 py-1">{v.available} Left</span>
      </div>
    );
  }
  if (state === "booked") {
    return (
      <span className="rounded-full bg-bad px-2.5 py-1 text-xs font-semibold text-white shadow">
        0 left · Fully booked
      </span>
    );
  }
  if (state === "out") return null;
  return (
    <span className="rounded-full bg-ok px-2.5 py-1 text-xs font-semibold text-white shadow">
      {v.available} pairs left
    </span>
  );
}

function hueOf(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360;
  return h;
}

/** Jab tak photo nahi hai: har article ka alag rang wala dummy shoe. */
function DummyShoe({ name, sub }: { name: string; sub?: string }) {
  const h = hueOf(name);

  return (
    <div
      className="flex h-full flex-col items-center justify-center gap-2 p-4"
      style={{ background: `hsl(${h} 35% 91%)` }}
    >
      <svg viewBox="0 0 200 110" className="w-3/4" aria-hidden="true">
        <path
          d="M14 84 V68 C14 62 18 58 24 57 L58 51 C70 41 82 31 96 31 L112 34 C118 49 128 57 143 61 L178 69 C189 72 194 78 194 84 Z"
          fill={`hsl(${h} 40% 48%)`}
        />
        <path
          d="M60 52 L96 40 M70 62 L104 50 M84 70 L116 58"
          stroke="#fff"
          strokeOpacity=".7"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <rect
          x="10"
          y="82"
          width="188"
          height="14"
          rx="7"
          fill={`hsl(${h} 30% 28%)`}
        />
      </svg>
      <span
        className="font-display text-xl font-bold"
        style={{ color: `hsl(${h} 40% 30%)` }}
      >
        {name}
      </span>
      {sub && (
        <span
          className="text-sm font-medium"
          style={{ color: `hsl(${h} 35% 35%)` }}
        >
          {sub}
        </span>
      )}
    </div>
  );
}

const inr = (n: number) => "₹" + n.toLocaleString("en-IN");

export default function ProductCard({
  article,
  onBook,
  highlight = "",
}: {
  article: CatalogArticle;
  onBook: (a: CatalogArticle) => void;
  highlight?: string;
}) {
  // undefined = user ne abhi koi colour nahi chuna
  const [userSel, setUserSel] = useState<number | undefined>(undefined);
  useEffect(() => setUserSel(undefined), [highlight]);

  // Search se match hone wala colour
  const auto = useMemo(() => {
    const q = highlight.trim().toLowerCase();
    if (!q || article.name.toLowerCase().includes(q)) return null;
    const i = article.variants.findIndex((v) =>
      v.colour.toLowerCase().includes(q),
    );
    return i >= 0 ? i : null;
  }, [highlight, article]);

  // Default colour: photo wala, jisme booking ho sakti ho usko pehle
  const defaultIndex = useMemo(() => {
    const vs = article.variants;
    let i = vs.findIndex((v) => v.available > 0 && v.imageUrl);
    if (i < 0) i = vs.findIndex((v) => v.stock > 0 && v.imageUrl);
    if (i < 0) i = vs.findIndex((v) => v.imageUrl);
    if (i < 0) i = vs.findIndex((v) => v.available > 0);
    if (i < 0 && vs.length > 0) i = 0;
    return i >= 0 ? i : null;
  }, [article]);

  const sel = userSel ?? auto ?? defaultIndex;
  const variant = sel !== null ? article.variants[sel] : undefined;

  const view: View = variant ?? article;
  const viewState = getState(view);
  const canBook = view.available > 0;

  const imgUrl = variant?.imageUrl ?? "";
  const colourOut = viewState === "out";

  // Jis URL ki photo load ho chuki hai; alag hai to loading dikhao
  const [loadedUrl, setLoadedUrl] = useState("");
  const loading = !!imgUrl && loadedUrl !== imgUrl;

  const [zoom, setZoom] = useState(false);
  const cardRef = useRef<HTMLElement>(null);

  // Card screen ke paas aate hi saare colours ki photo pehle se load karo
  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        article.variants.forEach((v) => {
          if (v.imageUrl) new window.Image().src = v.imageUrl;
        });
      },
      { rootMargin: "200px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [article]);

  const price =
    article.priceMin === article.priceMax
      ? inr(article.priceMin)
      : `${inr(article.priceMin)} – ${inr(article.priceMax)}`;

  const sizes = useMemo(() => {
    const src = variant ? [variant] : article.variants;
    return article.sizeLabels
      .map((label) => {
        const stock = src.reduce(
          (a, v) => a + (v.sizes.find((s) => s.label === label)?.stock ?? 0),
          0,
        );
        const available = src.reduce(
          (a, v) =>
            a + (v.sizes.find((s) => s.label === label)?.available ?? 0),
          0,
        );
        return { label, stock, available };
      })
      .filter((s) => s.stock > 0);
  }, [article, variant]);

  return (
    <article
      ref={cardRef}
      className="flex flex-col overflow-hidden rounded-xl border border-line bg-white"
    >
      <div
        className="relative aspect-square cursor-zoom-in bg-neutral-100"
        role="button"
        tabIndex={0}
        aria-label={`${article.name} photo bada karke dekho`}
        aria-busy={loading}
        onClick={() => setZoom(true)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setZoom(true);
          }
        }}
      >
        {imgUrl ? (
          <>
            {loading && (
              <div className="absolute inset-0 flex animate-pulse flex-col items-center justify-center gap-2 bg-neutral-200">
                <span className="h-8 w-8 animate-spin rounded-full border-4 border-neutral-400 border-t-transparent" />
                <span className="text-xs font-medium text-neutral-500">
                  Loading...
                </span>
              </div>
            )}
            <img
              key={imgUrl}
              ref={(el) => {
                // Photo pehle hi load ho chuki ho to onLoad nahi chalta
                if (el?.complete && el.naturalWidth) setLoadedUrl(imgUrl);
              }}
              src={imgUrl}
              alt={`${article.name} ${variant?.colour ?? ""}`}
              loading="lazy"
              onLoad={() => setLoadedUrl(imgUrl)}
              onError={() => setLoadedUrl(imgUrl)}
              className={`h-full w-full object-cover ${IMG_CLASS[viewState]} ${loading ? "invisible" : ""}`}
            />
          </>
        ) : (
          <div className={`h-full ${IMG_CLASS[viewState]}`}>
            <DummyShoe name={article.name} sub={variant?.colour} />
          </div>
        )}
        <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold text-brand shadow">
          {article.category}
        </span>
        <div className="absolute bottom-2 right-2 font-medium">
          <Badge v={view} />
        </div>
        {colourOut && (
          <div className="absolute right-2 bottom-2 rounded-full bg-black/70 px-2.5 py-1 text-[10px] font-semibold text-white shadow">
            OUT OF STOCK
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2 p-3">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="font-display text-lg font-semibold leading-tight">
            {article.name}
          </h3>
          <span className="font-display text-base font-semibold">{price}</span>
        </div>

        <div>
          <p className="mb-1 text-xs font-medium uppercase tracking-wide text-neutral-500">
            Colours ({article.variants.length})
          </p>
          <div className="flex flex-wrap gap-1.5">
            {article.variants.map((v, i) => {
              const st = getState(v);
              const active = sel === i;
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
                  type="button"
                  aria-pressed={active}
                  onClick={() => setUserSel(i)}
                  className={`rounded-full border px-2.5 py-1 text-xs font-medium ${tone}`}
                >
                  {v.colour}
                  {st === "out" ? "" : ` · ${v.available}`}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="mb-1 text-xs font-medium uppercase tracking-wide text-neutral-500">
            Sizes{variant ? ` · ${variant.colour}` : ""} (pairs left)
          </p>
          {sizes.length === 0 ? (
            <p className="text-sm text-neutral-400">No stock</p>
          ) : (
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
          )}
        </div>

        <button
          type="button"
          disabled={!canBook}
          onClick={() => onBook(article)}
          className="mt-auto rounded-lg bg-brand px-3 py-2 text-sm font-semibold text-white transition hover:bg-brand/90 disabled:cursor-not-allowed disabled:bg-neutral-200 disabled:text-neutral-500"
        >
          {canBook
            ? "Book order"
            : viewState === "out"
              ? "Out of stock"
              : "Fully booked"}
        </button>
      </div>
      {zoom && (
        <ImageLightbox
          article={article}
          startIndex={sel}
          onClose={() => setZoom(false)}
          fallback={(sub) => <DummyShoe name={article.name} sub={sub} />}
        />
      )}
    </article>
  );
}
