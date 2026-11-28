import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const addItemSchema = z.object({
  tableCode: z.string().min(1),
  menuItemId: z.string().min(1),
  quantity: z.number().int().min(1).max(50).default(1),
  addedBy: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const body = await req.json();
  const parsed = addItemSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const { tableCode, menuItemId, quantity, addedBy } = parsed.data;

  const table = await prisma.table.findUnique({ where: { code: tableCode } });
  if (!table) {
    return NextResponse.json({ error: "Mesa não encontrada" }, { status: 404 });
  }

  const menuItem = await prisma.menuItem.findFirst({
    where: { id: menuItemId, restaurantId: table.restaurantId, isAvailable: true },
  });
  if (!menuItem) {
    return NextResponse.json({ error: "Item indisponível" }, { status: 400 });
  }

  const cart = await prisma.tableCart.upsert({
    where: { tableId: table.id },
    create: { tableId: table.id },
    update: {},
  });

  const existing = await prisma.tableCartItem.findFirst({
    where: { cartId: cart.id, menuItemId },
  });

  if (existing) {
    await prisma.tableCartItem.update({
      where: { id: existing.id },
      data: { quantity: existing.quantity + quantity },
    });
  } else {
    await prisma.tableCartItem.create({
      data: { cartId: cart.id, menuItemId, quantity, addedBy },
    });
  }

  const updatedCart = await prisma.tableCart.findUnique({
    where: { id: cart.id },
    include: { items: { include: { menuItem: true }, orderBy: { createdAt: "asc" } } },
  });

  return NextResponse.json({ cart: updatedCart });
}
