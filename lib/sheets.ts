import { google, sheets_v4, Auth } from "googleapis";
import type { Order, OrderStatus, VariantRow } from "./types";

export interface OrderRow extends Order {
  row: number;
}

let cached: { sheets: sheets_v4.Sheets; spreadsheetId: string } | null = null;

export function getClient() {
  if (cached) return cached;
  const spreadsheetId = process.env.GOOGLE_SHEET_ID;
  if (!spreadsheetId) throw new Error("Server config missing: set GOOGLE_SHEET_ID");

  let auth: Auth.OAuth2Client;
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const refreshToken = process.env.GOOGLE_REFRESH_TOKEN;
  const email = process.env.GOOGLE_CLIENT_EMAIL;
  const key = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, "\n");

  if (clientId && clientSecret && refreshToken) {
    const oauth = new google.auth.OAuth2(clientId, clientSecret);
    oauth.setCredentials({ refresh_token: refreshToken });
    auth = oauth;
  } else if (email && key) {
    auth = new google.auth.JWT({ email, key, scopes: ["https://www.googleapis.com/auth/spreadsheets"] });
  } else {
    throw new Error("Server config missing: set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and GOOGLE_REFRESH_TOKEN");
  }
  cached = { sheets: google.sheets({ version: "v4", auth }), spreadsheetId };
  return cached;
}

/** Stock wale tabs (category tabs). .env me STOCK_TABS=Mens,Laddy,Kids */
export const stockTabs = () =>
  (process.env.STOCK_TABS || "Mens,Laddy,Kids")
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
const maxRows = () => Math.max(50, Number(process.env.STOCK_MAX_ROWS) || 2500);

export const categoryLabel = (tab: string) => (tab.trim().toLowerCase() === "laddy" ? "Ladies" : tab.trim());

export const ORDERS_TAB = "Orders";
export const ORDER_HEADERS = [
  "Order_ID",
  "Timestamp",
  "Salesman_Name",
  "Customer_Shop",
  "Category",
  "Article",
  "Colour",
  "Size",
  "Quantity",
  "Status",
];
/** A1 notation ke liye tab ka naam quote karta hai. */
export const q = (tab: string) => `'${tab.replace(/'/g, "''")}'`;

const str = (v: unknown) => (v == null ? "" : String(v).trim());
const num = (v: unknown) => {
  const n = Number(String(v ?? "").replace(/[^0-9.-]/g, ""));
  return Number.isFinite(n) ? n : 0;
};
function colLetter(i: number) {
  let s = "";
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}
function toStatus(v: unknown): OrderStatus {
  const s = str(v).toUpperCase();
  return s === "DISPATCHED" || s === "CANCELLED" ? s : "ACTIVE";
}

/** Ek category tab padhta hai. Headers se columns khud pehchanta hai; khali article = upar wala article. */
export function parseStock(values: unknown[][], tab: string): VariantRow[] {
  let h = -1;
  for (let i = 0; i < Math.min(values.length, 15); i++) {
    if ((values[i] ?? []).some((c) => /^article/i.test(str(c)))) {
      h = i;
      break;
    }
  }
  if (h < 0) throw new Error(`Tab '${tab}' me 'Article' header nahi mila (pehli 15 rows me).`);

  const head = (values[h] ?? []).map(str);
  const idx = (re: RegExp) => head.findIndex((x) => re.test(x));
  const iName = idx(/^article/i);
  const iColour = idx(/colou?r/i);
  const iPrice = idx(/price/i);
  const iTotal = idx(/^total/i);
  const iImg = idx(/image|photo/i);
  const sizeCols = head
    .map((x, i) => ({ x, i }))
    .filter((o) => /^size\s+\S/i.test(o.x))
    .map((o) => ({ label: o.x.replace(/^size\s+/i, "").trim(), col: colLetter(o.i), i: o.i }));

  if (iName < 0 || iColour < 0 || sizeCols.length === 0) {
    throw new Error(`Tab '${tab}': headers me 'Article', 'Colour' aur 'Size ...' columns hone chahiye.`);
  }

  const category = categoryLabel(tab);
  const out: VariantRow[] = [];
  let lastName = "";
  for (let r = h + 1; r < values.length; r++) {
    const row = values[r] ?? [];
    let name = str(row[iName]);
    const colour = str(row[iColour]);
    if (!name && !colour) continue;
    if (!name) name = lastName;
    else lastName = name;
    if (!name || !colour) continue;

    const sizes = sizeCols.map((s) => ({ label: s.label, col: s.col, stock: Math.max(0, Math.floor(num(row[s.i]))) }));
    out.push({
      tab,
      category,
      row: r + 1,
      article: name,
      colour,
      price: iPrice >= 0 ? num(row[iPrice]) : 0,
      imageUrl: iImg >= 0 ? toImageUrl(str(row[iImg])) : "",
      sizes,
      totalCol: iTotal >= 0 ? colLetter(iTotal) : null,
      total: iTotal >= 0 ? num(row[iTotal]) : sizes.reduce((a, s) => a + s.stock, 0),
    });
  }
  return out;
}

export function toImageUrl(raw: string): string {
  let u = raw.trim();
  if (!u) return "";
  const f = u.match(/^=\s*IMAGE\(\s*"([^"]+)"/i);
  if (f) u = f[1];
  const m =
    u.match(/drive\.google\.com\/file\/d\/([\w-]+)/) ||
    u.match(/drive\.google\.com\/(?:open|uc|thumbnail)\?(?:[^#]*&)?id=([\w-]+)/);
  if (m) return `https://lh3.googleusercontent.com/d/${m[1]}`;
  return u;
}

export async function readAll(): Promise<{ variants: VariantRow[]; orders: OrderRow[] }> {
  const { sheets, spreadsheetId } = getClient();
  const tabs = stockTabs();
  let res;
  try {
    res = await sheets.spreadsheets.values.batchGet({
      spreadsheetId,
      ranges: [...tabs.map((t) => `${q(t)}!A1:Q${maxRows()}`), `${ORDERS_TAB}!A2:J`],
      valueRenderOption: "UNFORMATTED_VALUE",
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (msg.includes("Unable to parse range")) {
      throw new Error(
        `Sheet me ye tabs hone chahiye: ${tabs.join(", ")} aur ${ORDERS_TAB}. Tab ke naam .env me STOCK_TABS me likho, aur local par /api/setup-sheet kholo (Orders tab banane ke liye).`
      );
    }
    if (msg.includes("invalid_grant")) {
      throw new Error("Refresh token expire/revoke ho gaya. /api/auth/google se naya token banao.");
    }
    throw e;
  }
  const ranges = res.data.valueRanges ?? [];
  const variants = tabs.flatMap((t, i) => parseStock((ranges[i]?.values ?? []) as unknown[][], t));
  const ordRange = ranges[tabs.length];

  const orders: OrderRow[] = (ordRange?.values ?? [])
    .map((r, i) => ({
      row: i + 2,
      orderId: str(r[0]),
      timestamp: str(r[1]),
      salesmanName: str(r[2]),
      customerShop: str(r[3]),
      category: str(r[4]),
      article: str(r[5]),
      colour: str(r[6]),
      size: str(r[7]),
      quantity: Math.max(0, Math.floor(num(r[8]))),
      status: toStatus(r[9]),
    }))
    .filter((x) => x.orderId);

  return { variants, orders };
}

export async function appendOrder(o: Order) {
  const { sheets, spreadsheetId } = getClient();
  await sheets.spreadsheets.values.append({
    spreadsheetId,
    range: `${ORDERS_TAB}!A:J`,
    valueInputOption: "RAW",
    insertDataOption: "INSERT_ROWS",
    requestBody: {
      values: [
        [o.orderId, o.timestamp, o.salesmanName, o.customerShop, o.category, o.article, o.colour, o.size, o.quantity, o.status],
      ],
    },
  });
}

export async function setOrderStatus(row: number, status: OrderStatus) {
  const { sheets, spreadsheetId } = getClient();
  await sheets.spreadsheets.values.update({
    spreadsheetId,
    range: `${ORDERS_TAB}!J${row}`,
    valueInputOption: "RAW",
    requestBody: { values: [[status]] },
  });
}

export interface StockCut {
  v: VariantRow;
  col: string; // size column letter
  newStock: number;
  take: number;
}

/** Dispatch: size cells se pairs ghatte hain + order DISPATCHED (ek hi call me). */
export async function dispatchOrder(orderRow: number, cuts: StockCut[]) {
  const { sheets, spreadsheetId } = getClient();
  const data: { range: string; values: (string | number)[][] }[] = cuts.map((c) => ({
    range: `${q(c.v.tab)}!${c.col}${c.v.row}`,
    values: [[c.newStock]],
  }));
  data.push({ range: `${ORDERS_TAB}!J${orderRow}`, values: [["DISPATCHED"]] });

  // Total Pairs agar formula nahi (plain number) hai to usse bhi ghatao
  const totals = cuts.filter((c) => c.v.totalCol);
  if (totals.length) {
    const f = await sheets.spreadsheets.values.batchGet({
      spreadsheetId,
      ranges: totals.map((c) => `${q(c.v.tab)}!${c.v.totalCol}${c.v.row}`),
      valueRenderOption: "FORMULA",
    });
    totals.forEach((c, i) => {
      const raw = f.data.valueRanges?.[i]?.values?.[0]?.[0];
      if (!(typeof raw === "string" && raw.startsWith("="))) {
        data.push({
          range: `${q(c.v.tab)}!${c.v.totalCol}${c.v.row}`,
          values: [[Math.max(0, c.v.total - c.take)]],
        });
      }
    });
  }
  await sheets.spreadsheets.values.batchUpdate({
    spreadsheetId,
    requestBody: { valueInputOption: "RAW", data },
  });
}
