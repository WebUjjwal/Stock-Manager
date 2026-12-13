import { NextResponse } from "next/server";
import { getClient, ORDERS_TAB, ORDER_HEADERS, stockTabs } from "@/lib/sheets";

export const dynamic = "force-dynamic";

/** One-time: sirf 'Orders' tab (aur uske headers) banata hai. Tumhari stock tabs ko haath nahi lagata. */
export async function GET() {
  if (process.env.ENABLE_SETUP !== "true") return new NextResponse("Not found", { status: 404 });
  try {
    const { sheets, spreadsheetId } = getClient();
    const meta = await sheets.spreadsheets.get({ spreadsheetId, fields: "sheets.properties.title" });
    const titles = (meta.data.sheets ?? []).map((s) => s.properties?.title ?? "");

    let createdOrders = false;
    if (!titles.includes(ORDERS_TAB)) {
      await sheets.spreadsheets.batchUpdate({
        spreadsheetId,
        requestBody: { requests: [{ addSheet: { properties: { title: ORDERS_TAB } } }] },
      });
      createdOrders = true;
    }
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: `${ORDERS_TAB}!A1:J1`,
      valueInputOption: "RAW",
      requestBody: { values: [ORDER_HEADERS] },
    });

    const missing = stockTabs().filter((t) => !titles.includes(t));
    return NextResponse.json({
      ok: true,
      createdOrdersTab: createdOrders,
      stockTabs: stockTabs(),
      missingStockTabs: missing,
      tabsInSheet: titles,
      note: missing.length
        ? `Ye stock tabs nahi mile: ${missing.join(", ")}. .env.local me STOCK_TABS theek karo (tabsInSheet me naam dekho).`
        : "Sab set hai.",
    });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Setup failed" }, { status: 500 });
  }
}
