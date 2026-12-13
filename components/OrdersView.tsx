"use client";

import { useMemo, useState } from "react";
import type { Order, OrderStatus } from "@/lib/types";

type Tab = OrderStatus | "ALL";
const TABS: { id: Tab; label: string }[] = [
  { id: "ACTIVE", label: "Active" },
  { id: "DISPATCHED", label: "Dispatched" },
  { id: "CANCELLED", label: "Cancelled" },
  { id: "ALL", label: "All" },
];

const STATUS_STYLE: Record<OrderStatus, string> = {
  ACTIVE: "bg-warn/15 text-warn",
  DISPATCHED: "bg-ok/15 text-ok",
  CANCELLED: "bg-neutral-200 text-neutral-600",
};

function fmtTime(ts: string) {
  const d = new Date(ts);
  if (isNaN(d.getTime())) return ts;
  return d.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

export default function OrdersView({
  orders,
  onChanged,
}: {
  orders: Order[];
  onChanged: () => Promise<void> | void;
}) {
  const [tab, setTab] = useState<Tab>("ACTIVE");
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders
      .filter((o) => (tab === "ALL" ? true : o.status === tab))
      .filter((o) => {
        if (!q) return true;
        return [o.orderId, o.salesmanName, o.customerShop, o.category, o.article, o.colour, o.size].some((f) =>
          f.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  }, [orders, tab, query]);

  async function act(o: Order, status: "CANCELLED" | "DISPATCHED") {
    let pin: string | undefined;
    if (status === "DISPATCHED") {
      const p = window.prompt(
        `Dispatch ${o.quantity} pairs (${o.article} ${o.colour} ${o.size}) to ${o.customerShop}?\nSheet me ${o.size} ka stock ${o.quantity} se ghatega.\n\nManager PIN (leave blank if none):`
      );
      if (p === null) return;
      pin = p;
    } else if (!window.confirm(`Cancel order ${o.orderId}? The ${o.quantity} pairs go back to available.`)) {
      return;
    }
    setBusyId(o.orderId);
    setError(null);
    try {
      const res = await fetch("/api/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: o.orderId, status, pin }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Update failed");
      await onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Update failed");
      await onChanged();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section>
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search by shop, salesman, article or order ID"
        aria-label="Search orders"
        className="w-full rounded-xl border border-line bg-white px-4 py-3 text-base"
      />
      <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-pressed={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium ${
              tab === t.id ? "border-ink bg-ink text-white" : "border-line bg-white text-neutral-700"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && (
        <p role="alert" className="mt-3 rounded-lg bg-bad/10 px-3 py-2 text-sm text-bad">
          {error}
        </p>
      )}

      {visible.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-line bg-white p-8 text-center text-neutral-600">
          {tab === "ACTIVE" ? "No active orders. Book one from the catalog." : "No orders in this view."}
        </div>
      ) : (
        <ul className="mt-4 grid gap-3 md:grid-cols-2">
          {visible.map((o) => {
            const busy = busyId === o.orderId;
            return (
              <li key={o.orderId} className="rounded-xl border border-line bg-white p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-display text-base font-semibold">{o.customerShop}</p>
                    <p className="text-sm text-neutral-600">
                      by {o.salesmanName} · {fmtTime(o.timestamp)}
                    </p>
                  </div>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_STYLE[o.status]}`}>
                    {o.status === "ACTIVE" ? "Active" : o.status === "DISPATCHED" ? "Dispatched" : "Cancelled"}
                  </span>
                </div>
                <p className="mt-2 text-sm">
                  <span className="font-semibold">{o.quantity} pairs</span> · {o.category} · {o.article} · {o.colour} · {o.size}
                </p>
                <p className="mt-0.5 text-xs text-neutral-500">
                  {o.orderId}
                </p>
                {o.status === "ACTIVE" && (
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => act(o, "CANCELLED")}
                      className="flex-1 rounded-lg border border-bad/40 py-2 text-sm font-semibold text-bad disabled:opacity-50"
                    >
                      Cancel order
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => act(o, "DISPATCHED")}
                      className="flex-1 rounded-lg bg-brand py-2 text-sm font-semibold text-white disabled:opacity-50"
                    >
                      {busy ? "Updating…" : "Dispatch"}
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
