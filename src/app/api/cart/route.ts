import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { discountedPriceCents, getActivePromotionDiscountMap } from "@/lib/restaurant-data";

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
    include: { items: { include: { menuItem: true }, orderBy: { createdAt: "asc" } } },
  });

  if (!cart) {
    return NextResponse.json({ cart: null });
  }

  const discountMap = await getActivePromotionDiscountMap(table.restaurantId);
  const items = cart.items.map((item) => ({
    ...item,
    unitPriceCents: discountedPriceCents(item.menuItem.priceCents, discountMap.get(item.menuItemId)),
  }));
  const totalCents = items.reduce((sum, item) => sum + item.unitPriceCents * item.quantity, 0);

  return NextResponse.json({ cart: { ...cart, items, totalCents } });
}
