import { prisma } from "@/lib/prisma";

// Salão e Takeaway são os cardápios "de sistema" — sempre existem. O
// backfill já criou um pra cada restaurante hoje; isso aqui é só a rede de
// segurança pra um restaurante criado depois (ou um dado de teste novo)
// nunca cair numa tela sem o cardápio de sistema correspondente.
export async function getOrCreateSystemMenu(restaurantId: string, kind: "SALAO" | "TAKEAWAY") {
  const existing = await prisma.menu.findFirst({ where: { restaurantId, kind } });
  if (existing) return existing;
  return prisma.menu.create({
    data: {
      restaurantId,
      kind,
      name: kind === "SALAO" ? "Salão" : "Takeaway",
      order: kind === "SALAO" ? 0 : 1,
    },
  });
}
