import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sortCategoriesBySchedule, isFeaturedGroupActiveNow, getCurrentMinutesInTimezone } from "@/lib/menu-schedule";

// O cliente faz polling nesta rota enquanto olha o cardápio, pra categoria/
// grupo de destaque trocar sozinho quando o horário vira, sem precisar
// recarregar a página (mesmo padrão de /api/orders pra cozinha/balcão) —
// nunca pode vir de cache, senão a troca de horário não aparece ao vivo.
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const restaurantId = searchParams.get("restaurantId");
  if (!restaurantId) {
    return NextResponse.json({ error: "restaurantId é obrigatório" }, { status: 400 });
  }

  const restaurant = await prisma.restaurant.findUnique({
    where: { id: restaurantId },
    select: { timezone: true },
  });
  if (!restaurant) {
    return NextResponse.json({ error: "Restaurante não encontrado" }, { status: 404 });
  }

  const [categories, featuredGroups] = await Promise.all([
    prisma.menuCategory.findMany({
      where: { restaurantId },
      orderBy: { order: "asc" },
      select: { id: true, startTime: true, endTime: true },
    }),
    prisma.featuredGroup.findMany({
      where: { restaurantId },
      orderBy: { order: "asc" },
      select: { id: true, name: true, description: true, startTime: true, endTime: true },
    }),
  ]);

  const nowMinutes = getCurrentMinutesInTimezone(restaurant.timezone);
  const categoryOrder = sortCategoriesBySchedule(categories, restaurant.timezone).map((c) => ({
    id: c.id,
    isActiveNow: c.isActiveNow,
  }));
  const activeFeaturedGroups = featuredGroups
    .filter((g) => isFeaturedGroupActiveNow(g.startTime, g.endTime, nowMinutes))
    .map((g) => ({ id: g.id, name: g.name, description: g.description }));

  return NextResponse.json(
    { categoryOrder, featuredGroups: activeFeaturedGroups },
    { headers: { "Cache-Control": "no-store, max-age=0" } }
  );
}
