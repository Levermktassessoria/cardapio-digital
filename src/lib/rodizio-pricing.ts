import { prisma } from "@/lib/prisma";

// Item adicionado de dentro do cardápio de peças de um Rodízio (TableCartItem
// com menuId apontando pra um Menu "RODIZIO") tem preço próprio desse
// cardápio — ver MenuItemMenu.isIncludedInTier/priceOverrideCents. Usado
// tanto por GET /api/cart (total ao vivo, antes de enviar) quanto por
// POST /api/cart/submit (preço final gravado no pedido), pra nunca divergir.
type RodizioCartItem = { menuId: string | null; menuItemId: string; menu?: { kind: string } | null };

export async function loadRodizioLinks(items: RodizioCartItem[]) {
  const rodizioItems = items.filter((item) => item.menuId && item.menu?.kind === "RODIZIO");
  if (rodizioItems.length === 0) return [];
  return prisma.menuItemMenu.findMany({
    where: { OR: rodizioItems.map((item) => ({ menuId: item.menuId!, menuItemId: item.menuItemId })) },
  });
}

export function findRodizioLink(
  links: { menuId: string; menuItemId: string; isIncludedInTier: boolean; priceOverrideCents: number | null }[],
  item: RodizioCartItem
) {
  if (!item.menuId) return undefined;
  return links.find((l) => l.menuId === item.menuId && l.menuItemId === item.menuItemId);
}
