import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import crypto from "crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { discountedPriceCents, effectiveDiscount, getActivePromotionDiscountMap } from "@/lib/restaurant-data";
import { computeUnitPriceCents } from "@/lib/modifier-pricing";
import { takeawayCartCookieName, TAKEAWAY_COOKIE_OPTIONS } from "@/lib/takeaway-cookies";
import { DEFAULT_TAKEAWAY_LEAD_MINUTES } from "@/lib/business-hours";

// Igual /api/cart (carrinho de mesa), mas sem mesa nenhuma — identificado
// só pelo cookie opaco (ver TakeawayCart no schema). Nunca aceita o token
// vindo do corpo/query da requisição, só do próprio cookie.
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const slug = searchParams.get("slug");
  if (!slug) {
    return NextResponse.json({ error: "slug é obrigatório" }, { status: 400 });
  }

  const token = cookies().get(takeawayCartCookieName(slug))?.value;
  if (!token) {
    return NextResponse.json({ cart: null }, { headers: { "Cache-Control": "no-store, max-age=0" } });
  }

  const cart = await prisma.takeawayCart.findUnique({
    where: { token },
    include: {
      items: {
        include: {
          menuItem: { include: { category: { select: { minAdvanceNoticeMinutes: true } } } },
          modifiers: true,
        },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  if (!cart) {
    return NextResponse.json({ cart: null }, { headers: { "Cache-Control": "no-store, max-age=0" } });
  }

  const discountMap = await getActivePromotionDiscountMap(cart.restaurantId);
  const items = cart.items.map((item) => {
    const discount = effectiveDiscount(item.menuItem, discountMap.get(item.menuItemId));
    const baseCents = discountedPriceCents(item.menuItem.priceCents, discount);
    return { ...item, unitPriceCents: computeUnitPriceCents(baseCents, item.modifiers) };
  });
  const totalCents = items.reduce((sum, item) => sum + item.unitPriceCents * item.quantity, 0);
  // Maior antecedência exigida entre as categorias presentes no carrinho —
  // pedido misto (ex. bolo + item normal) usa a antecedência do item mais
  // exigente, em vez de dividir o pedido (ver plano "Bolos personalizados").
  const requiredLeadTimeMinutes = Math.max(
    DEFAULT_TAKEAWAY_LEAD_MINUTES,
    ...items.map((item) => item.menuItem.category.minAdvanceNoticeMinutes ?? 0)
  );

  return NextResponse.json(
    { cart: { ...cart, items, totalCents, requiredLeadTimeMinutes } },
    { headers: { "Cache-Control": "no-store, max-age=0" } }
  );
}

const addItemSchema = z.object({
  restaurantSlug: z.string().min(1),
  menuItemId: z.string().min(1),
  quantity: z.number().int().min(1).max(50).default(1),
  notes: z.string().max(300).optional(),
  modifierOptionIds: z.array(z.string()).max(30).optional().default([]),
});

export async function POST(req: NextRequest) {
  const body = await req.json();
  const parsed = addItemSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const { restaurantSlug, menuItemId, quantity, notes, modifierOptionIds } = parsed.data;

  const restaurant = await prisma.restaurant.findUnique({ where: { slug: restaurantSlug } });
  if (!restaurant) {
    return NextResponse.json({ error: "Restaurante não encontrado" }, { status: 404 });
  }

  const menuItem = await prisma.menuItem.findFirst({
    where: { id: menuItemId, restaurantId: restaurant.id, isAvailable: true },
    include: {
      category: { select: { isCakeCategory: true } },
      modifierGroups: { include: { group: { include: { options: { where: { isAvailable: true } } } } } },
    },
  });
  if (!menuItem) {
    return NextResponse.json({ error: "Item indisponível" }, { status: 400 });
  }
  // Defesa em profundidade do hard gate — mesmo com o toggle desligado, o
  // filtro em buildMenuViewCategories já impede o cliente de ver/clicar
  // este item, mas uma chamada direta à API não pode depender só disso.
  if (menuItem.category.isCakeCategory && !restaurant.cakeBuilderEnabled) {
    return NextResponse.json({ error: "Item indisponível" }, { status: 400 });
  }

  // mesma validação do carrinho de mesa — nunca confia só no que o cliente mandou
  const selectedIds = new Set(modifierOptionIds);
  const selectedOptions: { id: string; name: string; priceCents: number; pricingMode: "ADDITIVE" | "ABSOLUTE" }[] = [];
  const validOptionIds = new Set(menuItem.modifierGroups.flatMap((link) => link.group.options.map((o) => o.id)));
  for (const id of Array.from(selectedIds)) {
    if (!validOptionIds.has(id)) {
      return NextResponse.json({ error: "Opção de modificador inválida" }, { status: 400 });
    }
  }
  for (const link of menuItem.modifierGroups) {
    const chosen = link.group.options.filter((o) => selectedIds.has(o.id));
    if (link.group.isRequired && chosen.length === 0) {
      return NextResponse.json({ error: `Escolha uma opção em "${link.group.name}"` }, { status: 400 });
    }
    if (!link.group.allowMultiple && chosen.length > 1) {
      return NextResponse.json({ error: `Só pode escolher 1 opção em "${link.group.name}"` }, { status: 400 });
    }
    selectedOptions.push(...chosen.map((o) => ({ ...o, pricingMode: link.group.pricingMode })));
  }

  const cookieName = takeawayCartCookieName(restaurantSlug);
  let token = cookies().get(cookieName)?.value;
  let cart = token ? await prisma.takeawayCart.findUnique({ where: { token } }) : null;
  if (!cart) {
    token = crypto.randomBytes(24).toString("base64url");
    cart = await prisma.takeawayCart.create({ data: { token, restaurantId: restaurant.id } });
  }

  const trimmedNotes = notes?.trim() || null;
  const hasCustomization = !!trimmedNotes || selectedOptions.length > 0;
  const existing = hasCustomization
    ? null
    : await prisma.takeawayCartItem.findFirst({
        where: { cartId: cart.id, menuItemId, notes: null, modifiers: { none: {} } },
      });

  if (existing) {
    await prisma.takeawayCartItem.update({
      where: { id: existing.id },
      data: { quantity: existing.quantity + quantity },
    });
  } else {
    await prisma.takeawayCartItem.create({
      data: {
        cartId: cart.id,
        menuItemId,
        quantity,
        notes: trimmedNotes,
        modifiers: {
          create: selectedOptions.map((o) => ({
            optionId: o.id,
            nameSnapshot: o.name,
            priceCentsSnapshot: o.priceCents,
            pricingModeSnapshot: o.pricingMode,
          })),
        },
      },
    });
  }

  const updatedCart = await prisma.takeawayCart.findUnique({
    where: { id: cart.id },
    include: { items: { include: { menuItem: true, modifiers: true }, orderBy: { createdAt: "asc" } } },
  });

  const res = NextResponse.json({ cart: updatedCart });
  res.cookies.set(cookieName, token!, TAKEAWAY_COOKIE_OPTIONS);
  return res;
}
