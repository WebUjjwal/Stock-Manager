"use client";

import { useMemo, useState } from "react";
import type { CatalogArticle } from "@/lib/types";
import { getState, type StockState } from "@/lib/stock";
import ProductCard from "./ProductCard";

type Filter = "all" | StockState;
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "available", label: "Available" },
  { id: "partial", label: "Partly ordered" },
  { id: "booked", label: "Fully booked" },
  { id: "out", label: "Out of stock" },
];

export default function Catalog({
  articles,
  onBook,
}: {
  articles: CatalogArticle[];
  onBook: (a: CatalogArticle) => void;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [category, setCategory] = useState("all");

  const categories = useMemo(
    () => Array.from(new Set(articles.map((a) => a.category))),
    [articles],
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return articles.filter((a) => {
      if (category !== "all" && a.category !== category) return false;
      if (filter !== "all" && getState(a) !== filter) return false;
      if (!q) return true;
      return (
        a.name.toLowerCase().includes(q) ||
        a.variants.some((v) => v.colour.toLowerCase().includes(q))
      );
    });
  }, [articles, query, filter, category]);

  return (
    <section>
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search by article or colour"
        aria-label="Search catalog"
        className="w-full rounded-xl border border-line bg-white px-4 py-3 text-base"
      />

      {categories.length > 1 && (
        <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1">
          {["all", ...categories].map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              aria-pressed={category === c}
              className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition ${
                category === c
                  ? "bg-brand text-white"
                  : "bg-white text-brand ring-1 ring-brand/30 hover:ring-brand"
              }`}
            >
              {c === "all" ? "All categories" : c}
            </button>
          ))}
        </div>
      )}

      <div className="-mx-4 mt-2 flex gap-2 overflow-x-auto px-4 pb-1">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            aria-pressed={filter === f.id}
            className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
              filter === f.id
                ? "border-ink bg-ink text-white"
                : "border-line bg-white text-neutral-700 hover:border-neutral-400"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <p className="mt-4 text-sm text-neutral-600">
        {visible.length} of {articles.length} articles
      </p>

      {visible.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-line bg-white p-8 text-center text-neutral-600">
          No articles match. Clear the search or pick another filter.
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-3 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {visible.map((a) => (
            <ProductCard
              key={`${a.category}-${a.name}`}
              article={a}
              onBook={onBook}
              highlight={query}
            />
          ))}
        </div>
      )}
    </section>
  );
}
