import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkStaffOrderAccess } from "@/lib/session";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// Funcionário confirma um pedido anômalo (quantidade grande) que estava
// esperando na caixa — vira "RECEIVED" e passa a aparecer na cozinha
// normalmente, como qualquer outro pedido.
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  if (!(await checkStaffOrderAccess())) {
    return NextResponse.json({ error: "Você não tem permissão pra essa ação." }, { status: 403 });
  }

  const order = await prisma.order.findUnique({ where: { id: params.id } });
  if (!order) {
    return NextResponse.json({ error: "Pedido não encontrado" }, { status: 404 });
  }
  if (order.status !== "PENDING_CONFIRMATION") {
    return NextResponse.json({ error: "Esse pedido não está esperando confirmação." }, { status: 400 });
  }

  const updated = await prisma.order.update({
    where: { id: order.id },
    data: { status: "RECEIVED" },
    include: { items: true, table: true },
  });

  return NextResponse.json({ order: updated }, { headers: { "Cache-Control": "no-store, max-age=0" } });
}
