import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  discountedPriceCents,
  effectiveDiscount,
  getActivePromotionDiscountMap,
  isRestaurantUsable,
} from "@/lib/restaurant-data";
import { computeUnitPriceCents } from "@/lib/modifier-pricing";
import { isWithinBusinessHours, DEFAULT_TAKEAWAY_LEAD_MINUTES } from "@/lib/business-hours";
import { takeawayCartCookieName, takeawayCustomerCookieName } from "@/lib/takeaway-cookies";

const submitSchema = z.object({
  restaurantSlug: z.string().min(1),
  pickupAt: z.string().datetime(),
  notes: z.string().max(500).optional(),
  // só "PAY_AT_PICKUP" existe por enquanto — campo já explícito (em vez de
  // fixo no servidor) pra quando o Stripe entrar, o checkout só passar a
  // mandar outro valor, sem mudar o formato desta rota.
  paymentMethod: z.literal("PAY_AT_PICKUP").default("PAY_AT_PICKUP"),
});

export async function POST(req: NextRequest) {
  const body = await req.json();
  const parsed = submitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const { restaurantSlug, pickupAt, notes, paymentMethod } = parsed.data;

  const restaurant = await prisma.restaurant.findUnique({
    where: { slug: restaurantSlug },
    include: { client: { select: { isActive: true } }, businessHours: true },
  });
  if (!restaurant) {
    return NextResponse.json({ error: "Restaurante não encontrado" }, { status: 404 });
  }
  if (!isRestaurantUsable(restaurant)) {
    return NextResponse.json({ error: "Restaurante indisponível" }, { status: 403 });
  }

  // Nunca confia no horário calculado pelo cliente — revalida contra o
  // BusinessHours do restaurante aqui, igual tudo mais no app.
  const pickupDate = new Date(pickupAt);
  if (Number.isNaN(pickupDate.getTime()) || !isWithinBusinessHours(restaurant.businessHours, pickupDate, restaurant.timezone)) {
    return NextResponse.json({ error: "Horário de levantamento inválido ou fora do funcionamento." }, { status: 400 });
  }

  const customerId = cookies().get(takeawayCustomerCookieName(restaurantSlug))?.value;
  const customer = customerId
    ? await prisma.customer.findFirst({ where: { id: customerId, restaurantId: restaurant.id } })
    : null;
  if (!customer) {
    return NextResponse.json(
      { error: "Cadastro não encontrado — recarregue a página e cadastre-se de novo." },
      { status: 400 }
    );
  }

  const cartToken = cookies().get(takeawayCartCookieName(restaurantSlug))?.value;
  const cart = cartToken
    ? await prisma.takeawayCart.findUnique({
        where: { token: cartToken },
        include: {
          items: {
            include: {
              menuItem: {
                include: { environment: true, category: { select: { isCakeCategory: true, minAdvanceNoticeMinutes: true } } },
              },
              modifiers: true,
            },
          },
        },
      })
    : null;
  if (!cart || cart.items.length === 0) {
    return NextResponse.json({ error: "O carrinho está vazio" }, { status: 400 });
  }

  for (const item of cart.items) {
    if (!item.menuItem.isAvailable) {
      return NextResponse.json({ error: `Item indisponível: ${item.menuItem.name}` }, { status: 400 });
    }
    // Defesa em profundidade do hard gate de Bolos personalizados — mesmo
    // critério de POST /api/takeaway/cart.
    if (item.menuItem.category.isCakeCategory && !restaurant.cakeBuilderEnabled) {
      return NextResponse.json({ error: `Item indisponível: ${item.menuItem.name}` }, { status: 400 });
    }
  }

  // Antecedência mínima real (não confia no que o cliente calculou pra
  // montar a lista de horários) — maior valor entre as categorias
  // presentes no carrinho, igual GET /api/takeaway/cart.
  const requiredLeadTimeMinutes = Math.max(
    DEFAULT_TAKEAWAY_LEAD_MINUTES,
    ...cart.items.map((item) => item.menuItem.category.minAdvanceNoticeMinutes ?? 0)
  );
  if (pickupDate.getTime() - Date.now() < requiredLeadTimeMinutes * 60000) {
    const hours = Math.round(requiredLeadTimeMinutes / 60);
    return NextResponse.json(
      { error: `Este pedido precisa de pelo menos ${hours}h de antecedência.` },
      { status: 400 }
    );
  }

  const discountMap = await getActivePromotionDiscountMap(restaurant.id);
  const unitPrice = (item: (typeof cart.items)[number]) => {
    const discount = effectiveDiscount(item.menuItem, discountMap.get(item.menuItemId));
    const baseCents = discountedPriceCents(item.menuItem.priceCents, discount);
    return computeUnitPriceCents(baseCents, item.modifiers);
  };
  const totalCents = cart.items.reduce((sum, item) => sum + unitPrice(item) * item.quantity, 0);

  const order = await prisma.order.create({
    data: {
      restaurantId: restaurant.id,
      customerId: customer.id,
      orderType: "TAKEAWAY",
      paymentMethod,
      status: "AWAITING_TAKEAWAY_APPROVAL",
      pickupAt: pickupDate,
      notes: notes?.trim() || null,
      totalCents,
      items: {
        create: cart.items.map((item) => ({
          menuItemId: item.menuItemId,
          quantity: item.quantity,
          notes: item.notes,
          nameSnapshot: item.menuItem.name,
          priceCentsSnapshot: unitPrice(item),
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
    include: { items: { include: { modifiers: true } } },
  });

  await prisma.takeawayCart.delete({ where: { id: cart.id } });

  return NextResponse.json({ order });
}
