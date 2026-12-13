import { NextResponse } from "next/server";
import { appendOrder, dispatchOrder, readAll, setOrderStatus, type StockCut } from "@/lib/sheets";
import { keyOf, norm } from "@/lib/stock";
import type { Order, VariantRow } from "@/lib/types";

export const dynamic = "force-dynamic";

const clean = (v: unknown, max = 80) => String(v ?? "").replace(/[\r\n\t]+/g, " ").trim().slice(0, max);
const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

function newOrderId() {
  return "ORD-" + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 5).toUpperCase();
}

const rowsFor = (variants: VariantRow[], category: string, article: string, colour: string) =>
  variants.filter(
    (v) => norm(v.category) === norm(category) && norm(v.article) === norm(article) && norm(v.colour) === norm(colour)
  );

/** Book: category + article + colour + size ke hisaab se ACTIVE row. Physical stock nahi ghatta. */
export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const salesmanName = clean(body?.salesmanName);
    const customerShop = clean(body?.customerShop);
    const category = clean(body?.category, 30);
    const article = clean(body?.article);
    const colour = clean(body?.colour);
    const size = clean(body?.size, 30);
    const quantity = Math.floor(Number(body?.quantity));

    if (!salesmanName) return fail("Salesman name is required", 400);
    if (!customerShop) return fail("Customer shop is required", 400);
    if (!category || !article || !colour || !size) return fail("Category, article, colour and size are required", 400);
    if (!Number.isFinite(quantity) || quantity < 1) return fail("Quantity must be at least 1", 400);

    const { variants, orders } = await readAll();
    const rows = rowsFor(variants, category, article, colour);
    const withSize = rows.filter((v) => v.sizes.some((s) => norm(s.label) === norm(size)));
    if (!withSize.length) return fail("Article / colour / size not found", 404);

    const stock = withSize.reduce(
      (a, v) => a + (v.sizes.find((s) => norm(s.label) === norm(size))?.stock ?? 0),
      0
    );
    const k = keyOf(category, article, colour, size);
    const ordered = orders
      .filter((o) => o.status === "ACTIVE" && keyOf(o.category, o.article, o.colour, o.size) === k)
      .reduce((a, o) => a + o.quantity, 0);
    const available = Math.max(0, stock - ordered);
    if (quantity > available) {
      return fail(`Only ${available} pairs left in this size/colour. Refresh and try again.`, 409);
    }

    const order: Order = {
      orderId: newOrderId(),
      timestamp: new Date().toISOString(),
      salesmanName,
      customerShop,
      category: withSize[0].category,
      article: withSize[0].article,
      colour: withSize[0].colour,
      size: withSize[0].sizes.find((s) => norm(s.label) === norm(size))!.label,
      quantity,
      status: "ACTIVE",
    };
    await appendOrder(order);
    return NextResponse.json({ order }, { status: 201 });
  } catch (e) {
    console.error("POST /api/orders", e);
    return fail(e instanceof Error ? e.message : "Could not save the order", 500);
  }
}

/** Cancel ya Dispatch. Dispatch par us size ke cell(s) se pairs ghatte hain. */
export async function PATCH(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const orderId = clean(body?.orderId);
    const status = clean(body?.status).toUpperCase();

    if (!orderId) return fail("Order ID is required", 400);
    if (status !== "CANCELLED" && status !== "DISPATCHED") {
      return fail("Status must be CANCELLED or DISPATCHED", 400);
    }

    const { variants, orders } = await readAll();
    const order = orders.find((o) => o.orderId === orderId);
    if (!order) return fail("Order not found", 404);
    if (order.status !== "ACTIVE") return fail(`Order is already ${order.status}`, 409);

    if (status === "CANCELLED") {
      await setOrderStatus(order.row, "CANCELLED");
      return NextResponse.json({ ok: true });
    }

    const requiredPin = process.env.MANAGER_PIN;
    if (requiredPin && clean(body?.pin, 40) !== requiredPin) return fail("Wrong manager PIN", 401);

    // Same article+colour kai rows me ho sakta hai; jahan stock hai wahan se ghatao
    const cuts: StockCut[] = [];
    let remaining = order.quantity;
    for (const v of rowsFor(variants, order.category, order.article, order.colour)) {
      const s = v.sizes.find((x) => norm(x.label) === norm(order.size));
      if (!s || s.stock <= 0 || remaining <= 0) continue;
      const take = Math.min(s.stock, remaining);
      cuts.push({ v, col: s.col, newStock: s.stock - take, take });
      remaining -= take;
    }
    if (remaining > 0) {
      return fail(
        `Sheet me ${order.article} ${order.colour} (${order.size}) ka stock kam hai. Pehle sheet me stock theek karo.`,
        409
      );
    }
    await dispatchOrder(order.row, cuts);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("PATCH /api/orders", e);
    return fail(e instanceof Error ? e.message : "Could not update the order", 500);
  }
}
