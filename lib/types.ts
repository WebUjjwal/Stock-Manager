export type OrderStatus = "ACTIVE" | "DISPATCHED" | "CANCELLED";

/** Stock sheet ki ek row = ek article + colour (kisi ek category tab me). */
export interface VariantRow {
  tab: string; // sheet tab ka naam (Mens / Laddy / Kids)
  category: string; // dikhane wala naam (Mens / Ladies / Kids)
  row: number; // sheet row number (1-based)
  article: string;
  colour: string;
  price: number;
  imageUrl: string;
  sizes: { label: string; col: string; stock: number }[];
  totalCol: string | null;
  total: number;
}

export interface Order {
  orderId: string;
  timestamp: string;
  salesmanName: string;
  customerShop: string;
  category: string;
  article: string;
  colour: string;
  size: string;
  quantity: number;
  status: OrderStatus;
}

export interface SizeStock {
  label: string;
  stock: number;
  ordered: number;
  available: number;
}

export interface ColourVariant {
  colour: string;
  price: number;
  imageUrl: string;
  sizes: SizeStock[];
  stock: number;
  ordered: number;
  available: number;
}

export interface CatalogArticle {
  category: string;
  name: string;
  imageUrl: string;
  priceMin: number;
  priceMax: number;
  sizeLabels: string[];
  variants: ColourVariant[];
  stock: number;
  ordered: number;
  available: number;
}
