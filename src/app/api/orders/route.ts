import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { isRestaurantUsable } from "@/lib/restaurant-data";

// A cozinha/balcão e o cliente fazem polling nesta rota — nunca pode vir de
// cache (nem do Next, nem da CDN da Vercel), senão pedido novo não aparece
// sem recarregar a página.
export const dynamic = "force-dynamic";
export const revalidate = 0;

const createOrderSchema = z.object({
  tableCode: z.string().min(1),
  notes: z.string().optional(),
  destination: z.enum(["KITCHEN", "COUNTER"]).default("KITCHEN"),
  items: z
    .array(
      z.object({
        menuItemId: z.string().min(1),
        quantity: z.number().int().min(1).max(50),
        notes: z.string().optional(),
      })
    )
    .min(1),
});

export async function POST(req: NextRequest) {
  const body = await req.json();
  const parsed = createOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const { tableCode, notes, destination, items } = parsed.data;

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

  const menuItems = await prisma.menuItem.findMany({
    where: { id: { in: items.map((i) => i.menuItemId) }, restaurantId: table.restaurantId },
    include: { environment: true },
  });
  const menuItemById = new Map(menuItems.map((m) => [m.id, m]));

  for (const item of items) {
    const menuItem = menuItemById.get(item.menuItemId);
    if (!menuItem || !menuItem.isAvailable) {
      return NextResponse.json(
        { error: `Item indisponível: ${item.menuItemId}` },
        { status: 400 }
      );
    }
  }

  const totalCents = items.reduce((sum, item) => {
    const menuItem = menuItemById.get(item.menuItemId)!;
    return sum + menuItem.priceCents * item.quantity;
  }, 0);

  const order = await prisma.order.create({
    data: {
      tableId: table.id,
      restaurantId: table.restaurantId,
      destination,
      notes,
      totalCents,
      items: {
        create: items.map((item) => {
          const menuItem = menuItemById.get(item.menuItemId)!;
          return {
            menuItemId: menuItem.id,
            quantity: item.quantity,
            notes: item.notes,
            nameSnapshot: menuItem.name,
            priceCentsSnapshot: menuItem.priceCents,
            prepTimeMinutesSnapshot: menuItem.prepTimeMinutes,
            environmentIdSnapshot: menuItem.environment.id,
            environmentNameSnapshot: menuItem.environment.name,
          };
        }),
      },
    },
    include: { items: true, table: true },
  });

  return NextResponse.json({ order });
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const restaurantId = searchParams.get("restaurantId");
  const tableCode = searchParams.get("tableCode");
  const destination = searchParams.get("destination");
  const activeOnly = searchParams.get("activeOnly") === "true";

  if (!restaurantId) {
    return NextResponse.json({ error: "restaurantId é obrigatório" }, { status: 400 });
  }

  const restaurant = await prisma.restaurant.findUnique({
    where: { id: restaurantId },
    select: { isActive: true, client: { select: { isActive: true } } },
  });
  if (!restaurant || !isRestaurantUsable(restaurant)) {
    return NextResponse.json({ error: "Restaurante indisponível" }, { status: 403 });
  }

  const orders = await prisma.order.findMany({
    where: {
      restaurantId,
      ...(destination ? { destination } : {}),
      ...(tableCode ? { table: { code: tableCode } } : {}),
      ...(activeOnly ? { status: { in: ["RECEIVED", "PREPARING", "READY", "PENDING_CONFIRMATION"] } } : {}),
    },
    include: { items: { include: { modifiers: true } }, table: true, customer: true },
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json(
    { orders },
    { headers: { "Cache-Control": "no-store, max-age=0" } }
  );
}
