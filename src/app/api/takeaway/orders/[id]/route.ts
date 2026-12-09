import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// Pra página de rastreio do cliente — diferente de GET /api/orders (usado
// pelo pedido de mesa), essa rota NUNCA filtra por status: o cliente
// precisa continuar vendo o resultado final (entregue/cancelado), não só
// enquanto está ativo. O id do pedido (cuid, não sequencial) já é o
// segredo de verdade, igual Table.code; o slug é só uma camada extra.
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const { searchParams } = new URL(req.url);
  const slug = searchParams.get("slug");

  const order = await prisma.order.findFirst({
    where: {
      id: params.id,
      orderType: "TAKEAWAY",
      ...(slug ? { restaurant: { slug } } : {}),
    },
    include: { items: { include: { modifiers: true } }, customer: true },
  });
  if (!order) {
    return NextResponse.json({ error: "Pedido não encontrado" }, { status: 404 });
  }

  return NextResponse.json({ order }, { headers: { "Cache-Control": "no-store, max-age=0" } });
}
