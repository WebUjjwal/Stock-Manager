import { NextResponse } from "next/server";
import { readAll } from "@/lib/sheets";
import { buildCatalog } from "@/lib/stock";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { variants, orders } = await readAll();
    const articles = buildCatalog(variants, orders);
    return NextResponse.json({ articles, orders }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("GET /api/inventory", e);
    return NextResponse.json({ error: e instanceof Error ? e.message : "Could not read the sheet" }, { status: 500 });
  }
}
