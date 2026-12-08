import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// Polled pela tela da cozinha/balcão (KdsBoard) junto com os pedidos — toda
// mesa com um aviso pendente de "chamar empregado" ou "pedir a conta".
export async function GET(req: NextRequest) {
  const restaurantId = req.nextUrl.searchParams.get("restaurantId");
  if (!restaurantId) {
    return NextResponse.json({ error: "restaurantId é obrigatório" }, { status: 400 });
  }

  const tables = await prisma.table.findMany({
    where: {
      restaurantId,
      isStaffOrderTable: false,
      OR: [{ callWaiterAt: { not: null } }, { requestBillAt: { not: null } }],
    },
    select: { code: true, label: true, callWaiterAt: true, requestBillAt: true },
    orderBy: [{ callWaiterAt: "asc" }, { requestBillAt: "asc" }],
  });

  return NextResponse.json({ tables });
}
