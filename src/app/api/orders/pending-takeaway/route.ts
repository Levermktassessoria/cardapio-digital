import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { checkFeatureViewAccess } from "@/lib/session";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// Fonte do sino de notificações pra pedidos de takeaway aguardando
// aprovação — rota autenticada (diferente das rotas públicas de
// pedido/mesa), nunca devolve erro pra quem não tem permissão, só uma
// lista vazia, pra não quebrar o sino de quem não tem acesso a "encomendas".
export async function GET(req: NextRequest) {
  const restaurantId = req.nextUrl.searchParams.get("restaurantId");
  if (!restaurantId) {
    return NextResponse.json({ error: "restaurantId é obrigatório" }, { status: 400 });
  }

  const session = await getServerSession(authOptions);
  const sameRestaurant = session?.user.role === "SUPER_ADMIN" || session?.user.restaurantId === restaurantId;
  if (!sameRestaurant || !(await checkFeatureViewAccess("encomendas"))) {
    return NextResponse.json({ orders: [] }, { headers: { "Cache-Control": "no-store, max-age=0" } });
  }

  const orders = await prisma.order.findMany({
    where: { restaurantId, orderType: "TAKEAWAY", status: "AWAITING_TAKEAWAY_APPROVAL" },
    include: { customer: { select: { name: true } } },
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json(
    {
      orders: orders.map((o) => ({
        id: o.id,
        customerName: o.customer?.name ?? "Cliente",
        createdAt: o.createdAt,
      })),
    },
    { headers: { "Cache-Control": "no-store, max-age=0" } }
  );
}
