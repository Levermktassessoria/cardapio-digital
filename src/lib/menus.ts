import { prisma } from "@/lib/prisma";

// Salão e Takeaway são os cardápios "de sistema" — sempre existem. O
// backfill já criou um pra cada restaurante no banco de teste; isso aqui é
// a rede de segurança que faz o mesmo backfill sozinha (auto-reparo) na
// primeira vez que QUALQUER restaurante passa por aqui sem ainda ter um
// Menu "SALAO" — cobre tanto um restaurante novo quanto um banco (ex.:
// produção) que nunca rodou o backfill manual. Sem isso, o primeiro deploy
// desta feature num banco sem backfill mostraria o cardápio de todo
// restaurante vazio (os itens existentes não apontam pra Menu nenhum).
export async function getOrCreateSystemMenu(restaurantId: string, kind: "SALAO" | "TAKEAWAY") {
  const existing = await prisma.menu.findFirst({ where: { restaurantId, kind } });
  if (existing) return existing;
  const menu = await prisma.menu.create({
    data: {
      restaurantId,
      kind,
      name: kind === "SALAO" ? "Salão" : "Takeaway",
      order: kind === "SALAO" ? 0 : 1,
    },
  });
  // Takeaway começa vazio de propósito (o dono escolhe o que mandar pra lá);
  // só o Salão herda tudo que já existia, pra nunca sumir produto nenhum.
  if (kind === "SALAO") {
    const items = await prisma.menuItem.findMany({
      where: { category: { restaurantId } },
      select: { id: true },
    });
    if (items.length > 0) {
      await prisma.menuItemMenu.createMany({
        data: items.map((item) => ({ menuId: menu.id, menuItemId: item.id })),
        skipDuplicates: true,
      });
    }
  }
  return menu;
}
