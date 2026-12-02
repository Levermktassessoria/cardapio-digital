import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { discountedPriceCents, effectiveDiscount, getActivePromotionDiscountMap } from "@/lib/restaurant-data";
import { computeUnitPriceCents } from "@/lib/modifier-pricing";

// Pollado pelo cliente a cada poucos segundos — nunca pode vir de cache.
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const tableCode = searchParams.get("tableCode");
  if (!tableCode) {
    return NextResponse.json({ error: "tableCode é obrigatório" }, { status: 400 });
  }

  const table = await prisma.table.findUnique({ where: { code: tableCode } });
  if (!table) {
    return NextResponse.json({ error: "Mesa não encontrada" }, { status: 404 });
  }

  const cart = await prisma.tableCart.findUnique({
    where: { tableId: table.id },
    include: {
      items: {
        include: { menuItem: true, modifiers: true },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!cart) {
    return NextResponse.json({ cart: null }, { headers: { "Cache-Control": "no-store, max-age=0" } });
  }

  const discountMap = await getActivePromotionDiscountMap(table.restaurantId);
  const items = cart.items.map((item) => {
    const discount = effectiveDiscount(item.menuItem, discountMap.get(item.menuItemId));
    const baseCents = discountedPriceCents(item.menuItem.priceCents, discount);
    return {
      ...item,
      unitPriceCents: computeUnitPriceCents(baseCents, item.modifiers),
    };
  });
  const totalCents = items.reduce((sum, item) => sum + item.unitPriceCents * item.quantity, 0);

  return NextResponse.json(
    { cart: { ...cart, items, totalCents } },
    { headers: { "Cache-Control": "no-store, max-age=0" } }
  );
}
