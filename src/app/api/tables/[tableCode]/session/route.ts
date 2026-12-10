import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// Cliente faz polling aqui enquanto espera o funcionário liberar a mesa —
// sem login, igual o resto do fluxo do cliente.
export async function GET(req: NextRequest, { params }: { params: { tableCode: string } }) {
  const table = await prisma.table.findUnique({
    where: { code: params.tableCode },
    select: { sessionStatus: true, activeRodizioMenuId: true },
  });
  if (!table) {
    return NextResponse.json({ error: "Mesa não encontrada" }, { status: 404 });
  }
  return NextResponse.json({ sessionStatus: table.sessionStatus, activeRodizioMenuId: table.activeRodizioMenuId });
}
