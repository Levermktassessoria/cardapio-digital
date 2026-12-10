import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  discountedPriceCents,
  effectiveDiscount,
  getActivePromotionDiscountMap,
  isRestaurantUsable,
} from "@/lib/restaurant-data";
import { computeUnitPriceCents } from "@/lib/modifier-pricing";
import { isAnomalousCart } from "@/lib/order-analytics";
import { loadRodizioLinks, findRodizioLink } from "@/lib/rodizio-pricing";
import { prisma } from "@/lib/prisma";

const submitSchema = z.object({
  tableCode: z.string().min(1),
  notes: z.string().optional(),
  destination: z.enum(["KITCHEN", "COUNTER"]).default("KITCHEN"),
});

export async function POST(req: NextRequest) {
  const body = await req.json();
  const parsed = submitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const { tableCode, notes, destination } = parsed.data;

  const table = await prisma.table.findUnique({
    where: { code: tableCode },
    include: { restaurant: { select: { isActive: true, client: { select: { isActive: true } } } } },
  });
  if (!table) {
    return NextResponse.json({ error: "Mesa não encontrada" }, { status: 404 });
  }
  if (!isRestaurantUsable(table.restaurant)) {
    return NextResponse.json({ error: "Restaurante indisponível" }, { status: 403 });
  }
  if (!table.isStaffOrderTable && table.sessionStatus !== "ABERTA") {
    return NextResponse.json({ error: "Essa mesa ainda não foi liberada pelo restaurante" }, { status: 403 });
  }

  const cart = await prisma.tableCart.findUnique({
    where: { tableId: table.id },
    include: {
      items: { include: { menuItem: { include: { environment: true } }, menu: true, modifiers: true } },
    },
  });

  if (!cart || cart.items.length === 0) {
    return NextResponse.json({ error: "O carrinho da mesa está vazio" }, { status: 400 });
  }

  for (const item of cart.items) {
    if (!item.menuItem.isAvailable) {
      return NextResponse.json(
        { error: `Item indisponível: ${item.menuItem.name}` },
        { status: 400 }
      );
    }
  }

  // Item adicionado de dentro do cardápio de peças de um Rodízio tem preço
  // próprio pra esse cardápio (ver MenuItemMenu.isIncludedInTier/
  // priceOverrideCents) — mesmo helper usado por GET /api/cart, pra nunca
  // divergir entre o total mostrado antes de enviar e o total gravado aqui.
  const [discountMap, rodizioLinks] = await Promise.all([
    getActivePromotionDiscountMap(table.restaurantId),
    loadRodizioLinks(cart.items),
  ]);
  const unitPrice = (item: (typeof cart.items)[number]) => {
    const rodizioLink = findRodizioLink(rodizioLinks, item);
    if (rodizioLink?.isIncludedInTier) return 0;
    if (rodizioLink?.priceOverrideCents != null) return rodizioLink.priceOverrideCents;
    const discount = effectiveDiscount(item.menuItem, discountMap.get(item.menuItemId));
    const baseCents = discountedPriceCents(item.menuItem.priceCents, discount);
    return computeUnitPriceCents(baseCents, item.modifiers);
  };

  const totalCents = cart.items.reduce((sum, item) => sum + unitPrice(item) * item.quantity, 0);

  // O produto de entrada de um nível de Rodízio nunca entra no carrinho
  // compartilhado (ver POST /api/rodizio/start — é um fluxo à parte, com
  // aprovação igual a "pedir acesso à mesa"). O que PODE estar aqui são
  // peças de um nível já liberado — se alguma vier de um nível que ainda
  // não foi liberado pra essa mesa (cliente não deu início, ou ainda está
  // aguardando aprovação), bloqueia aqui: é a única trava de verdade antes
  // de ir pra cozinha (o cardápio de peças em si sempre pode ser navegado).
  const lockedRodizioItem = cart.items.find(
    (item) => item.menuId && item.menu?.kind === "RODIZIO" && item.menuId !== table.activeRodizioMenuId
  );
  if (lockedRodizioItem) {
    return NextResponse.json(
      { error: `Dê início ao rodízio "${lockedRodizioItem.menu!.name}" antes de enviar essas peças.` },
      { status: 403 }
    );
  }

  // Pedido do próprio balcão (ex.: catering de 10 coxinhas no caixa) nunca
  // passa por essa checagem — só pedido vindo de verdade do QR do cliente.
  const needsConfirmation = !table.isStaffOrderTable && isAnomalousCart(cart.items);

  const order = await prisma.order.create({
    data: {
      tableId: table.id,
      restaurantId: table.restaurantId,
      destination,
      notes,
      totalCents,
      ...(needsConfirmation ? { status: "PENDING_CONFIRMATION" } : {}),
      items: {
        create: cart.items.map((item) => ({
          menuItemId: item.menuItemId,
          quantity: item.quantity,
          notes: item.notes,
          nameSnapshot: item.menuItem.name,
          priceCentsSnapshot: unitPrice(item),
          isRodizioInclusion: !!findRodizioLink(rodizioLinks, item)?.isIncludedInTier,
          prepTimeMinutesSnapshot: item.menuItem.prepTimeMinutes,
          environmentIdSnapshot: item.menuItem.environment.id,
          environmentNameSnapshot: item.menuItem.environment.name,
          modifiers: {
            create: item.modifiers.map((m) => ({
              optionId: m.optionId,
              nameSnapshot: m.nameSnapshot,
              priceCentsSnapshot: m.priceCentsSnapshot,
              pricingModeSnapshot: m.pricingModeSnapshot,
            })),
          },
        })),
      },
    },
    include: { items: { include: { modifiers: true } }, table: true },
  });

  await prisma.tableCart.delete({ where: { id: cart.id } });

  return NextResponse.json({ order });
}
