import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

const addItemSchema = z.object({
  tableCode: z.string().min(1),
  menuItemId: z.string().min(1),
  quantity: z.number().int().min(1).max(50).default(1),
  addedBy: z.string().optional(),
  notes: z.string().max(300).optional(),
  modifierOptionIds: z.array(z.string()).max(30).optional().default([]),
  // Preenchido quando adicionado de dentro do cardápio de peças de um
  // Rodízio — usado no submit pra achar o preço daquele cardápio (ver
  // MenuItemMenu.priceOverrideCents), nunca no cardápio normal.
  menuId: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const body = await req.json();
  const parsed = addItemSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const { tableCode, menuItemId, quantity, addedBy, notes, modifierOptionIds, menuId } = parsed.data;

  const table = await prisma.table.findUnique({ where: { code: tableCode } });
  if (!table) {
    return NextResponse.json({ error: "Mesa não encontrada" }, { status: 404 });
  }
  // Reforço de verdade (não só escondido na tela) — sem isso, alguém
  // poderia chamar essa rota direto e pedir numa mesa que ninguém aprovou.
  if (!table.isStaffOrderTable && table.sessionStatus !== "ABERTA") {
    return NextResponse.json({ error: "Essa mesa ainda não foi liberada pelo restaurante" }, { status: 403 });
  }

  const menuItem = await prisma.menuItem.findFirst({
    where: { id: menuItemId, restaurantId: table.restaurantId, isAvailable: true },
    include: {
      modifierGroups: {
        include: { group: { include: { options: { where: { isAvailable: true } } } } },
      },
    },
  });
  if (!menuItem) {
    return NextResponse.json({ error: "Item indisponível" }, { status: 400 });
  }
  // Produto de entrada de um nível de Rodízio nunca vai pro carrinho — ele
  // só libera o nível via POST /api/rodizio/start. A UI nunca leva aqui
  // pra esse item, isso é só a trava de verdade no servidor.
  if (menuItem.rodizioTierMenuId) {
    return NextResponse.json({ error: "Esse produto não pode ser adicionado ao carrinho." }, { status: 400 });
  }

  // confere cada grupo ligado a este prato: obrigatório precisa ter escolha,
  // "só uma opção" não pode vir com mais de uma marcada — nunca confia só no
  // que o cliente mandou
  const selectedIds = new Set(modifierOptionIds);
  const selectedOptions: {
    id: string;
    name: string;
    priceCents: number;
    pricingMode: "ADDITIVE" | "ABSOLUTE";
  }[] = [];
  const validOptionIds = new Set(
    menuItem.modifierGroups.flatMap((link) => link.group.options.map((o) => o.id))
  );
  for (const id of Array.from(selectedIds)) {
    if (!validOptionIds.has(id)) {
      return NextResponse.json({ error: "Opção de modificador inválida" }, { status: 400 });
    }
  }
  for (const link of menuItem.modifierGroups) {
    const chosen = link.group.options.filter((o) => selectedIds.has(o.id));
    if (link.group.isRequired && chosen.length === 0) {
      return NextResponse.json(
        { error: `Escolha uma opção em "${link.group.name}"` },
        { status: 400 }
      );
    }
    if (!link.group.allowMultiple && chosen.length > 1) {
      return NextResponse.json(
        { error: `Só pode escolher 1 opção em "${link.group.name}"` },
        { status: 400 }
      );
    }
    selectedOptions.push(...chosen.map((o) => ({ ...o, pricingMode: link.group.pricingMode })));
  }

  // Numa mesa com QR code, mais de uma pessoa pode tentar adicionar ao
  // mesmo tempo o PRIMEIRO item (carrinho ainda não existe) — duas
  // requisições concorrentes tentando criar o mesmo carrinho fazem o
  // upsert falhar (corrida na constraint única de tableId); se isso
  // acontecer, o carrinho já foi criado pela outra requisição, só busca ele.
  let cart;
  try {
    cart = await prisma.tableCart.upsert({
      where: { tableId: table.id },
      create: { tableId: table.id },
      update: {},
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      cart = await prisma.tableCart.findUniqueOrThrow({ where: { tableId: table.id } });
    } else {
      throw err;
    }
  }

  const trimmedNotes = notes?.trim() || null;
  const hasCustomization = !!trimmedNotes || selectedOptions.length > 0;

  // Precisa bater também o menuId — o mesmo prato pedido de dentro do
  // cardápio normal e de dentro de um Rodízio tem preços possivelmente
  // diferentes (ver submit), então nunca pode juntar numa linha só.
  const existing = hasCustomization
    ? null
    : await prisma.tableCartItem.findFirst({
        where: { cartId: cart.id, menuItemId, menuId: menuId ?? null, notes: null, modifiers: { none: {} } },
      });

  if (existing) {
    await prisma.tableCartItem.update({
      where: { id: existing.id },
      data: { quantity: existing.quantity + quantity },
    });
  } else {
    await prisma.tableCartItem.create({
      data: {
        cartId: cart.id,
        menuItemId,
        menuId,
        quantity,
        addedBy,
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

  const updatedCart = await prisma.tableCart.findUnique({
    where: { id: cart.id },
    include: {
      items: {
        include: { menuItem: true, modifiers: true },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  return NextResponse.json({ cart: updatedCart });
}
