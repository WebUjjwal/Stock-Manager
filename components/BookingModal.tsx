"use client";

import { useEffect, useMemo, useState } from "react";
import type { CatalogArticle } from "@/lib/types";

const NAME_KEY = "salesman-name";

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-lg border px-3 py-2 text-left text-sm font-medium transition ${
        active ? "border-brand bg-brand text-white" : "border-line bg-white hover:border-neutral-400"
      }`}
    >
      {children}
    </button>
  );
}

export default function BookingModal({
  article,
  onClose,
  onBooked,
}: {
  article: CatalogArticle;
  onClose: () => void;
  onBooked: () => Promise<void> | void;
}) {
  const [salesman, setSalesman] = useState("");
  const [shop, setShop] = useState("");
  const [size, setSize] = useState("");
  const [colour, setColour] = useState("");
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      setSalesman(localStorage.getItem(NAME_KEY) ?? "");
    } catch {}
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  // Step 1: available sizes
  const sizeOptions = useMemo(
    () =>
      article.sizeLabels
        .map((label) => ({
          label,
          available: article.variants.reduce((a, v) => a + (v.sizes.find((s) => s.label === label)?.available ?? 0), 0),
        }))
        .filter((o) => o.available > 0),
    [article]
  );

  // Step 2: colours that have stock in the chosen size
  const colourOptions = useMemo(
    () =>
      size
        ? article.variants
            .map((v) => ({ colour: v.colour, available: v.sizes.find((s) => s.label === size)?.available ?? 0 }))
            .filter((o) => o.available > 0)
        : [],
    [article, size]
  );

  const max = colourOptions.find((c) => c.colour === colour)?.available ?? 0;
  const clamp = (n: number) => Math.min(max, Math.max(1, Math.floor(n) || 1));

  function pickSize(s: string) {
    setSize(s);
    setColour("");
    setQty(1);
  }
  function pickColour(c: string, available: number) {
    setColour(c);
    setQty((q) => Math.min(available, Math.max(1, q)));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!size || !colour) return setError("Size aur colour chuno.");
    if (!salesman.trim() || !shop.trim()) return setError("Enter your name and the customer's shop.");
    setBusy(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          salesmanName: salesman,
          customerShop: shop,
          category: article.category,
          article: article.name,
          colour,
          size,
          quantity: qty,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not book the order");
      try {
        localStorage.setItem(NAME_KEY, salesman.trim());
      } catch {}
      await onBooked();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not book the order");
      await onBooked();
    } finally {
      setBusy(false);
    }
  }

  const field = "mt-1 w-full rounded-lg border border-line bg-white px-3 py-2.5 text-base";

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4"
      onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}
    >
      <form
        onSubmit={submit}
        role="dialog"
        aria-modal="true"
        aria-label="Book order"
        className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-paper p-5 sm:rounded-2xl"
      >
        <h2 className="font-display text-xl font-semibold">Book {article.name}</h2>
        <p className="mt-1 text-sm text-neutral-600">{article.available} pairs available in total</p>

        <p className="mt-4 text-sm font-medium">1. Size chuno</p>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {sizeOptions.map((o) => (
            <Chip key={o.label} active={size === o.label} onClick={() => pickSize(o.label)}>
              <span className="block font-semibold">{o.label}</span>
              <span className={`block text-xs ${size === o.label ? "text-white/80" : "text-neutral-500"}`}>
                {o.available} pairs
              </span>
            </Chip>
          ))}
        </div>

        {size && (
          <>
            <p className="mt-4 text-sm font-medium">2. Colour chuno ({size})</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {colourOptions.map((o) => (
                <Chip key={o.colour} active={colour === o.colour} onClick={() => pickColour(o.colour, o.available)}>
                  <span className="block font-semibold">{o.colour}</span>
                  <span className={`block text-xs ${colour === o.colour ? "text-white/80" : "text-neutral-500"}`}>
                    {o.available} pairs left
                  </span>
                </Chip>
              ))}
            </div>
          </>
        )}

        {colour && (
          <div className="mt-4">
            <span className="text-sm font-medium">3. Pairs</span>
            <div className="mt-1 flex items-center gap-2">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() => setQty((q) => clamp(q - 1))}
                className="h-11 w-11 rounded-lg border border-line bg-white text-xl"
              >
                −
              </button>
              <input
                inputMode="numeric"
                aria-label="Quantity"
                value={qty}
                onChange={(e) => setQty(clamp(Number(e.target.value.replace(/\D/g, ""))))}
                className="h-11 w-20 rounded-lg border border-line bg-white text-center text-base"
              />
              <button
                type="button"
                aria-label="Increase quantity"
                onClick={() => setQty((q) => clamp(q + 1))}
                className="h-11 w-11 rounded-lg border border-line bg-white text-xl"
              >
                +
              </button>
              <button type="button" onClick={() => setQty(max)} className="ml-auto text-sm font-medium text-brand underline">
                Book all {max}
              </button>
            </div>
          </div>
        )}

        <label className="mt-4 block text-sm font-medium">
          Salesman name
          <input className={field} value={salesman} onChange={(e) => setSalesman(e.target.value)} autoComplete="name" />
        </label>
        <label className="mt-3 block text-sm font-medium">
          Customer shop
          <input className={field} value={shop} onChange={(e) => setShop(e.target.value)} />
        </label>

        {error && (
          <p role="alert" className="mt-3 rounded-lg bg-bad/10 px-3 py-2 text-sm text-bad">
            {error}
          </p>
        )}

        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="flex-1 rounded-lg border border-line bg-white py-3 font-semibold"
          >
            Close
          </button>
          <button
            type="submit"
            disabled={busy || !size || !colour}
            className="flex-1 rounded-lg bg-brand py-3 font-semibold text-white disabled:opacity-50"
          >
            {busy ? "Booking…" : colour ? `Book ${qty} pairs` : "Book"}
          </button>
        </div>
      </form>
    </div>
  );
}
