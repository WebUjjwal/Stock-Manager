"use client";

import { useCallback, useEffect, useState } from "react";
import type { CatalogArticle, Order } from "@/lib/types";
import Catalog from "@/components/Catalog";
import OrdersView from "@/components/OrdersView";
import BookingModal from "@/components/BookingModal";
import Image from "next/image";

const POLL_MS = 20_000;

export default function Home() {
  const [articles, setArticles] = useState<CatalogArticle[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [view, setView] = useState<"catalog" | "orders">("catalog");
  const [booking, setBooking] = useState<CatalogArticle | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/inventory", { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not load data");
      setArticles(data.articles);
      setOrders(data.orders);
      setError(null);
      setUpdatedAt(new Date());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(() => {
      if (!document.hidden) load();
    }, POLL_MS);
    const onVisible = () => !document.hidden && load();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load]);

  const activeCount = orders.filter((o) => o.status === "ACTIVE").length;

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 bg-ink text-white">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3">
          <h1 className="font-display text-md md:font-semibold">
            Stock &amp; Orders
          </h1>
          <nav className="ml-auto flex rounded-full bg-white/10 p-1 text-sm font-medium">
            <button
              type="button"
              onClick={() => setView("catalog")}
              aria-pressed={view === "catalog"}
              className={`rounded-full px-4 py-1.5 ${view === "catalog" ? "bg-white text-ink" : ""}`}
            >
              Catalog
            </button>
            <button
              type="button"
              onClick={() => setView("orders")}
              aria-pressed={view === "orders"}
              className={`rounded-full px-4 py-1.5 ${view === "orders" ? "bg-white text-ink" : ""}`}
            >
              Orders{activeCount > 0 ? ` (${activeCount})` : ""}
            </button>
          </nav>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              load();
            }}
            aria-label="Refresh data"
            title={
              updatedAt
                ? `Updated ${updatedAt.toLocaleTimeString("en-IN")}`
                : "Refresh"
            }
            className="rounded-full bg-white/10 px-3 py-1.5 text-sm"
          >
            Refresh
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-4">
        {error && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-bad/30 bg-bad/10 p-4 text-sm text-bad"
          >
            <p className="font-semibold">Couldn&apos;t load the sheet</p>
            <p className="mt-1">{error}</p>
            <button
              type="button"
              onClick={load}
              className="mt-2 font-semibold underline"
            >
              Try again
            </button>
          </div>
        )}

        {loading && articles.length === 0 ? (
          <div
            className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
            aria-busy="true"
          >
            {Array.from({ length: 10 }).map((_, i) => (
              <div
                key={i}
                className="h-72 animate-pulse rounded-xl bg-neutral-200"
              />
            ))}
          </div>
        ) : view === "catalog" ? (
          <Catalog articles={articles} onBook={setBooking} />
        ) : (
          <OrdersView orders={orders} onChanged={load} />
        )}
      </main>

      {booking && (
        <BookingModal
          article={booking}
          onClose={() => setBooking(null)}
          onBooked={load}
        />
      )}
    </div>
  );
}
