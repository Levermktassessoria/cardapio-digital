import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// Cliente faz polling aqui enquanto espera o funcionário liberar a mesa —
// sem login, igual o resto do fluxo do cliente.
export async function GET(req: NextRequest, { params }: { params: { tableCode: string } }) {
  const table = await prisma.table.findUnique({
    where: { code: params.tableCode },
    select: { id: true, sessionStatus: true, activeRodizioMenuId: true },
  });
  if (!table) {
    return NextResponse.json({ error: "Mesa não encontrada" }, { status: 404 });
  }

  // Pedido de início de rodízio esperando o balcão aceitar (ver POST
  // /api/rodizio/start) — o cliente precisa saber disso pra mostrar
  // "aguardando aprovação" dentro do cardápio de peças.
  const pending = await prisma.order.findFirst({
    where: { tableId: table.id, status: "AWAITING_RODIZIO_APPROVAL" },
    include: { items: { include: { menuItem: { select: { rodizioTierMenuId: true } } } } },
  });
  const pendingRodizioMenuId = pending?.items.find((i) => i.menuItem?.rodizioTierMenuId)?.menuItem?.rodizioTierMenuId ?? null;

  return NextResponse.json({
    sessionStatus: table.sessionStatus,
    activeRodizioMenuId: table.activeRodizioMenuId,
    pendingRodizioMenuId,
  });
}
