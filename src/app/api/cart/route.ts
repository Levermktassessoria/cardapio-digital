import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { discountedPriceCents, effectiveDiscount, getActivePromotionDiscountMap } from "@/lib/restaurant-data";
import { computeUnitPriceCents } from "@/lib/modifier-pricing";
import { loadRodizioLinks, findRodizioLink } from "@/lib/rodizio-pricing";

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
        include: { menuItem: true, modifiers: true, menu: true },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!cart) {
    return NextResponse.json({ cart: null }, { headers: { "Cache-Control": "no-store, max-age=0" } });
  }

  const [discountMap, rodizioLinks] = await Promise.all([
    getActivePromotionDiscountMap(table.restaurantId),
    loadRodizioLinks(cart.items),
  ]);
  const items = cart.items.map((item) => {
    const rodizioLink = findRodizioLink(rodizioLinks, item);
    const unitPriceCents = rodizioLink?.isIncludedInTier
      ? 0
      : rodizioLink?.priceOverrideCents != null
        ? rodizioLink.priceOverrideCents
        : computeUnitPriceCents(
            discountedPriceCents(item.menuItem.priceCents, effectiveDiscount(item.menuItem, discountMap.get(item.menuItemId))),
            item.modifiers
          );
    return { ...item, unitPriceCents };
  });
  const totalCents = items.reduce((sum, item) => sum + item.unitPriceCents * item.quantity, 0);

  return NextResponse.json(
    { cart: { ...cart, items, totalCents } },
    { headers: { "Cache-Control": "no-store, max-age=0" } }
  );
}
