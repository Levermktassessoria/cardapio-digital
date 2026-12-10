"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireFeatureAction } from "@/lib/session";

function revalidateCardapio() {
  revalidatePath("/admin/cardapio");
}

// Liga/desliga o recurso de Rodízio Japonês pro restaurante inteiro — a
// confirmação de aviso ("só ative se for restaurante japonês...") fica no
// ConfirmDialog do lado do cliente, aqui só grava a escolha já confirmada.
export async function updateRodizioEnabled(enabled: boolean) {
  const session = await requireFeatureAction("cardapio", "edit");
  await prisma.restaurant.update({
    where: { id: session.user.restaurantId },
    data: { rodizioEnabled: enabled },
  });
  revalidateCardapio();
}

export async function listMenus() {
  const session = await requireFeatureAction("cardapio", "view");
  return prisma.menu.findMany({
    where: { restaurantId: session.user.restaurantId },
    orderBy: { order: "asc" },
  });
}

export async function listMenusForItem(menuItemId: string) {
  const session = await requireFeatureAction("cardapio", "edit");
  const [menus, links, item] = await Promise.all([
    prisma.menu.findMany({
      where: { restaurantId: session.user.restaurantId },
      orderBy: { order: "asc" },
    }),
    prisma.menuItemMenu.findMany({
      where: { menuItemId },
      select: { menuId: true, isIncludedInTier: true, priceOverrideCents: true },
    }),
    prisma.menuItem.findFirst({ where: { id: menuItemId }, select: { rodizioTierMenuId: true } }),
  ]);
  const linkByMenuId = new Map(links.map((l) => [l.menuId, l]));
  return {
    menus: menus.map((m) => {
      const link = linkByMenuId.get(m.id);
      return {
        ...m,
        attached: !!link,
        isIncludedInTier: link?.isIncludedInTier ?? false,
        priceOverrideCents: link?.priceOverrideCents ?? null,
      };
    }),
    rodizioTierMenuId: item?.rodizioTierMenuId ?? null,
  };
}

export async function setItemMenu(menuItemId: string, menuId: string, attach: boolean) {
  const session = await requireFeatureAction("cardapio", "edit");
  const [item, menu] = await Promise.all([
    prisma.menuItem.findFirst({ where: { id: menuItemId, restaurantId: session.user.restaurantId } }),
    prisma.menu.findFirst({ where: { id: menuId, restaurantId: session.user.restaurantId } }),
  ]);
  if (!item || !menu) throw new Error("Inválido");

  if (attach) {
    await prisma.menuItemMenu.upsert({
      where: { menuId_menuItemId: { menuId, menuItemId } },
      create: { menuId, menuItemId },
      update: {},
    });
  } else {
    await prisma.menuItemMenu.deleteMany({ where: { menuId, menuItemId } });
  }
  revalidateCardapio();
}

// Vínculo produto↔cardápio de um nível de Rodízio — diferente de
// setItemMenu (só presença), aqui também grava se o prato é de graça
// (incluído no rodízio) e/ou tem preço próprio pra esse cardápio (ex.:
// bebida paga à parte, com preço igual ou diferente do normal).
// Retorna {ok,error} em vez de lançar — igual tables.ts/takeaway-orders.ts:
// o Next.js esconde a mensagem de erro de verdade de um `throw` numa
// Server Action quando em produção (view do usuário vira um texto genérico
// de erro interno), então validação esperada (não um bug) sempre devolve o
// motivo como dado, nunca como exceção.
export async function setRodizioItemLink(
  menuItemId: string,
  menuId: string,
  pricing: { attach: boolean; isIncludedInTier: boolean; priceOverrideEuros: string }
) {
  const session = await requireFeatureAction("cardapio", "edit");
  const [item, menu] = await Promise.all([
    prisma.menuItem.findFirst({ where: { id: menuItemId, restaurantId: session.user.restaurantId } }),
    prisma.menu.findFirst({ where: { id: menuId, restaurantId: session.user.restaurantId, kind: "RODIZIO" } }),
  ]);
  if (!item || !menu) return { ok: false as const, error: "Produto ou cardápio inválido." };

  if (!pricing.attach) {
    await prisma.menuItemMenu.deleteMany({ where: { menuId, menuItemId } });
    revalidateCardapio();
    return { ok: true as const };
  }

  const trimmedPrice = pricing.priceOverrideEuros.trim().replace(",", ".");
  const priceOverrideCents =
    trimmedPrice.length === 0 || Number.isNaN(parseFloat(trimmedPrice))
      ? null
      : Math.round(parseFloat(trimmedPrice) * 100);

  await prisma.menuItemMenu.upsert({
    where: { menuId_menuItemId: { menuId, menuItemId } },
    create: { menuId, menuItemId, isIncludedInTier: pricing.isIncludedInTier, priceOverrideCents },
    update: { isIncludedInTier: pricing.isIncludedInTier, priceOverrideCents },
  });
  revalidateCardapio();
  return { ok: true as const };
}

// Marca/desmarca um produto já existente do Salão como a entrada de um
// nível de Rodízio — ao ser pedido, libera o cardápio de peças desse Menu
// pra mesa (depois do balcão aceitar). Um produto só pode ser entrada de
// UM nível (MenuItem.rodizioTierMenuId é @unique), e um nível só tem UMA
// entrada — por isso confere aqui antes, pra dar um erro legível em vez de
// estourar a constraint única do banco.
export async function setItemRodizioTier(menuItemId: string, menuId: string | null) {
  const session = await requireFeatureAction("cardapio", "edit");
  const item = await prisma.menuItem.findFirst({
    where: { id: menuItemId, restaurantId: session.user.restaurantId },
  });
  if (!item) return { ok: false as const, error: "Produto inválido." };

  if (menuId === null) {
    await prisma.menuItem.update({ where: { id: menuItemId }, data: { rodizioTierMenuId: null } });
    revalidateCardapio();
    return { ok: true as const };
  }

  const menu = await prisma.menu.findFirst({ where: { id: menuId, restaurantId: session.user.restaurantId, kind: "RODIZIO" } });
  if (!menu) return { ok: false as const, error: "Nível de rodízio inválido." };

  const alreadyTaken = await prisma.menuItem.findFirst({ where: { rodizioTierMenuId: menuId, id: { not: menuItemId } } });
  if (alreadyTaken) {
    return { ok: false as const, error: `"${menu.name}" já tem outro produto de entrada (${alreadyTaken.name}).` };
  }

  await prisma.menuItem.update({ where: { id: menuItemId }, data: { rodizioTierMenuId: menuId } });
  revalidateCardapio();
  return { ok: true as const };
}

// Cardápio de peças de um nível de Rodízio Japonês — só existe se o
// restaurante tiver ativado o recurso (ver updateRodizioEnabled acima). O
// produto de entrada (preço, foto, categoria, ambiente) é criado
// separadamente pelo fluxo normal de "Adicionar produto" no Salão, depois
// ligado aqui via setItemRodizioTier — assim reaproveita o
// ProductEditDrawer de sempre em vez de adivinhar categoria/ambiente.
export async function createRodizioTier(name: string) {
  const session = await requireFeatureAction("cardapio", "edit");
  if (name.trim().length < 2) return { ok: false as const, error: "Nome inválido." };
  const restaurant = await prisma.restaurant.findUnique({
    where: { id: session.user.restaurantId },
    select: { rodizioEnabled: true },
  });
  if (!restaurant?.rodizioEnabled) {
    return { ok: false as const, error: "Ative o Rodízio Japonês antes de criar um nível." };
  }

  const count = await prisma.menu.count({ where: { restaurantId: session.user.restaurantId } });
  const menu = await prisma.menu.create({
    data: { restaurantId: session.user.restaurantId, name: name.trim(), kind: "RODIZIO", order: count },
  });
  revalidateCardapio();
  return { ok: true as const, menuId: menu.id };
}

// Apaga o nível (e os vínculos de peças junto — nunca apaga os produtos em
// si, só desvincula, mesmo critério de deleteMenu) e desvincula (não
// apaga) o produto de entrada, se algum apontava pra ele.
export async function deleteRodizioTier(menuId: string) {
  const session = await requireFeatureAction("cardapio", "edit");
  const menu = await prisma.menu.findFirst({ where: { id: menuId, restaurantId: session.user.restaurantId } });
  if (!menu) return { ok: false as const, error: "Nível não encontrado." };
  if (menu.kind !== "RODIZIO") return { ok: false as const, error: "Esse cardápio não é um nível de rodízio." };

  await prisma.menu.delete({ where: { id: menuId } });
  revalidateCardapio();
  return { ok: true as const };
}

export async function createMenu(name: string) {
  const session = await requireFeatureAction("cardapio", "edit");
  if (name.trim().length < 2) throw new Error("Nome inválido");
  const count = await prisma.menu.count({ where: { restaurantId: session.user.restaurantId } });
  const menu = await prisma.menu.create({
    data: { restaurantId: session.user.restaurantId, name: name.trim(), kind: "CUSTOM", order: count },
  });
  revalidateCardapio();
  return menu.id;
}

// Cardápio "de sistema" (Salão/Takeaway) nunca pode ser apagado — só os
// criados livremente pelo dono (kind "CUSTOM"). Produto que também está em
// outro cardápio nunca é apagado, só perde o vínculo com este; só é apagado
// de verdade o produto que ficou SEM NENHUM cardápio por causa desta remoção
// (ou seja, só estava neste).
export async function deleteMenu(menuId: string) {
  const session = await requireFeatureAction("cardapio", "edit");
  const menu = await prisma.menu.findFirst({ where: { id: menuId, restaurantId: session.user.restaurantId } });
  if (!menu) throw new Error("Cardápio não encontrado.");
  if (menu.kind !== "CUSTOM") throw new Error("Esse cardápio não pode ser apagado.");

  await prisma.$transaction(async (tx) => {
    const links = await tx.menuItemMenu.findMany({ where: { menuId }, select: { menuItemId: true } });
    const linkedItemIds = links.map((l) => l.menuItemId);

    await tx.menuItemMenu.deleteMany({ where: { menuId } });

    if (linkedItemIds.length > 0) {
      const stillLinked = await tx.menuItemMenu.findMany({
        where: { menuItemId: { in: linkedItemIds } },
        select: { menuItemId: true },
      });
      const stillLinkedSet = new Set(stillLinked.map((l) => l.menuItemId));
      const orphanIds = linkedItemIds.filter((id) => !stillLinkedSet.has(id));
      if (orphanIds.length > 0) {
        await tx.menuItem.deleteMany({ where: { id: { in: orphanIds } } });
      }
    }

    await tx.menu.delete({ where: { id: menuId } });
  });
  revalidateCardapio();
}
