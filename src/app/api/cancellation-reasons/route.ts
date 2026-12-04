import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// Leitura pública (sem sessão) — usada tanto pelo cardápio do cliente
// quanto pela tela de cozinha/balcão, nenhum dos dois tem login de dono.
export async function GET(req: NextRequest) {
  const restaurantId = req.nextUrl.searchParams.get("restaurantId");
  if (!restaurantId) {
    return NextResponse.json({ error: "restaurantId é obrigatório" }, { status: 400 });
  }

  const [restaurant, reasons] = await Promise.all([
    prisma.restaurant.findUnique({ where: { id: restaurantId }, select: { cancellationFormTitle: true } }),
    prisma.cancellationReason.findMany({
      where: { restaurantId },
      orderBy: { createdAt: "asc" },
      select: { id: true, label: true },
    }),
  ]);

  if (!restaurant) {
    return NextResponse.json({ error: "Restaurante não encontrado" }, { status: 404 });
  }

  return NextResponse.json({
    title: restaurant.cancellationFormTitle ?? "Por que você quer cancelar?",
    reasons,
  });
}
