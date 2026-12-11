import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// Cardápio de peças de um nível de Rodízio Japonês — sempre pode ser
// navegado (ver descrições, fotos, preços), mesmo sem o rodízio liberado
// ainda pra essa mesa — a trava de verdade é só no ENVIO do pedido (ver
// POST /api/cart/submit), não na navegação. Isso é proposital: o cliente
// pode olhar o cardápio de peças antes de decidir dar início ao rodízio.
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const tableCode = searchParams.get("tableCode");
  const menuId = searchParams.get("menuId");
  if (!tableCode || !menuId) {
    return NextResponse.json({ error: "tableCode e menuId são obrigatórios" }, { status: 400 });
  }

  const table = await prisma.table.findUnique({ where: { code: tableCode } });
  if (!table) {
    return NextResponse.json({ error: "Mesa não encontrada" }, { status: 404 });
  }

  const menu = await prisma.menu.findFirst({
    where: { id: menuId, restaurantId: table.restaurantId, kind: "RODIZIO" },
  });
  if (!menu) {
    return NextResponse.json({ error: "Nível de rodízio não encontrado" }, { status: 404 });
  }

  const categories = await prisma.menuCategory.findMany({
    where: { restaurantId: table.restaurantId, items: { some: { isAvailable: true, menus: { some: { menuId } } } } },
    orderBy: { order: "asc" },
    include: {
      items: {
        where: { isAvailable: true, menus: { some: { menuId } } },
        orderBy: { order: "asc" },
        include: {
          menus: { where: { menuId } },
          tags: { include: { tag: true } },
          modifierGroups: {
            orderBy: { order: "asc" },
            include: {
              group: { include: { options: { where: { isAvailable: true }, orderBy: { order: "asc" } } } },
            },
          },
        },
      },
    },
  });

  const categoriesView = categories.map((category) => ({
    id: category.id,
    name: category.name,
    description: category.description,
    isActiveNow: true,
    items: category.items.map((item) => {
      // Sempre existe (o where acima já garante) — incluído = de graça;
      // senão, preço próprio desse cardápio ou, se nenhum, o preço normal.
      const link = item.menus[0];
      const isRodizioIncluded = !!link?.isIncludedInTier;
      const finalPriceCents = isRodizioIncluded ? 0 : (link?.priceOverrideCents ?? item.priceCents);
      return {
        id: item.id,
        name: item.name,
        description: item.description,
        imageUrl: item.imageUrl,
        modelGlbUrl: item.modelGlbUrl,
        modelUsdzUrl: item.modelUsdzUrl,
        // Igual a finalPriceCents de propósito — aqui nunca é "promoção"
        // (sem comparação de preço "de antes"), só incluso (sem valor
        // nenhum, ver isRodizioIncluded) ou pago (preço único, sem risco).
        priceCents: finalPriceCents,
        finalPriceCents,
        isRodizioIncluded,
        promotionTitle: null,
        promotionId: null,
        promotionBadgeColor: null,
        featuredGroupId: null,
        rodizioTierMenuId: item.rodizioTierMenuId,
        dietaryTags: item.dietaryTags
          ? item.dietaryTags.split(",").map((t) => t.trim()).filter(Boolean)
          : [],
        tags: item.tags.map((link) => ({
          id: link.tag.id,
          name: link.tag.name,
          description: link.tag.description,
        })),
        modifierGroups: item.modifierGroups.map((link) => ({
          id: link.group.id,
          name: link.group.name,
          isRequired: link.group.isRequired,
          allowMultiple: link.group.allowMultiple,
          pricingMode: link.group.pricingMode,
          options: link.group.options.map((o) => ({ id: o.id, name: o.name, priceCents: o.priceCents })),
        })),
      };
    }),
  }));

  return NextResponse.json(
    { menuName: menu.name, categories: categoriesView },
    { headers: { "Cache-Control": "no-store, max-age=0" } }
  );
}
