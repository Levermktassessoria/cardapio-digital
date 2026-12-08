import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// Cliente toca em "Toque pra começar" — pede acesso à mesa. Idempotente:
// se a mesa já está PENDENTE ou ABERTA, não faz nada, só devolve o estado
// atual (evita duplo-pedido de acesso se o cliente tocar duas vezes).
export async function POST(req: NextRequest, { params }: { params: { tableCode: string } }) {
  const table = await prisma.table.findUnique({
    where: { code: params.tableCode },
    select: { id: true, sessionStatus: true },
  });
  if (!table) {
    return NextResponse.json({ error: "Mesa não encontrada" }, { status: 404 });
  }

  if (table.sessionStatus !== "LIVRE") {
    return NextResponse.json({ sessionStatus: table.sessionStatus });
  }

  const updated = await prisma.table.update({
    where: { id: table.id },
    data: { sessionStatus: "PENDENTE", sessionRequestedAt: new Date() },
  });

  return NextResponse.json({ sessionStatus: updated.sessionStatus });
}
