import type { CatalogArticle, ColourVariant, Order, VariantRow } from "./types";

export type StockState = "available" | "partial" | "booked" | "out";

export const norm = (s: string) => s.trim().toLowerCase();
export const keyOf = (category: string, article: string, colour: string, size: string) =>
  `${norm(category)}|${norm(article)}|${norm(colour)}|${norm(size)}`;

interface Acc {
  article: CatalogArticle;
  colours: Map<string, { colour: string; price: number; imageUrl: string; sizes: Map<string, number> }>;
}

export function buildCatalog(variants: VariantRow[], orders: Order[]): CatalogArticle[] {
  const active = new Map<string, number>();
  for (const o of orders) {
    if (o.status !== "ACTIVE") continue;
    const k = keyOf(o.category, o.article, o.colour, o.size);
    active.set(k, (active.get(k) ?? 0) + o.quantity);
  }

  const groups = new Map<string, Acc>();
  for (const v of variants) {
    const gk = `${norm(v.category)}|${norm(v.article)}`;
    let g = groups.get(gk);
    if (!g) {
      g = {
        article: {
          category: v.category,
          name: v.article,
          imageUrl: "",
          priceMin: v.price,
          priceMax: v.price,
          sizeLabels: [],
          variants: [],
          stock: 0,
          ordered: 0,
          available: 0,
        },
        colours: new Map(),
      };
      groups.set(gk, g);
    }
    const art = g.article;
    if (!art.imageUrl && v.imageUrl) art.imageUrl = v.imageUrl;
    if (v.price > 0) {
      art.priceMin = art.priceMin > 0 ? Math.min(art.priceMin, v.price) : v.price;
      art.priceMax = Math.max(art.priceMax, v.price);
    }

    // Same article+colour kai rows me ho (alag price/size set) to merge
    const ck = norm(v.colour);
    let c = g.colours.get(ck);
    if (!c) {
      c = { colour: v.colour, price: v.price, imageUrl: v.imageUrl, sizes: new Map() };
      g.colours.set(ck, c);
    }
    if (!c.imageUrl && v.imageUrl) c.imageUrl = v.imageUrl;
    for (const s of v.sizes) {
      c.sizes.set(s.label, (c.sizes.get(s.label) ?? 0) + s.stock);
      if (!art.sizeLabels.includes(s.label)) art.sizeLabels.push(s.label);
    }
  }

  return Array.from(groups.values()).map(({ article: art, colours }) => {
    for (const c of colours.values()) {
      const sizes = art.sizeLabels.map((label) => {
        const stock = c.sizes.get(label) ?? 0;
        const ordered = active.get(keyOf(art.category, art.name, c.colour, label)) ?? 0;
        return { label, stock, ordered, available: Math.max(0, stock - ordered) };
      });
      const variant: ColourVariant = {
        colour: c.colour,
        price: c.price,
        imageUrl: c.imageUrl,
        sizes,
        stock: sizes.reduce((a, s) => a + s.stock, 0),
        ordered: sizes.reduce((a, s) => a + Math.min(s.ordered, s.stock), 0),
        available: sizes.reduce((a, s) => a + s.available, 0),
      };
      art.variants.push(variant);
      art.stock += variant.stock;
      art.ordered += variant.ordered;
      art.available += variant.available;
    }
    return art;
  });
}

export function getState(a: { stock: number; ordered: number; available: number }): StockState {
  if (a.stock <= 0) return "out";
  if (a.available <= 0) return "booked";
  if (a.ordered > 0) return "partial";
  return "available";
}
