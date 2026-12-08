"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireFeatureAction } from "@/lib/session";
import { logAudit } from "@/lib/audit";

// Criação em lote depois da revisão humana do que a IA extraiu do PDF —
// separado de src/lib/actions/menu.ts de propósito: o formato (lote,
// validação em uma passada só, createMany) é bem diferente das funções
// CRUD de um item só que já existem lá, igual src/lib/actions/menu-themes.ts
// já é separado por assunto.

const ReviewedItemSchema = z.object({
  name: z.string().trim().min(1),
  description: z.string().trim().nullable(),
  priceEuros: z.number().positive().max(2000),
  environmentId: z.string().min(1),
});

const ReviewedCategorySchema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("new"), name: z.string().trim().min(1), items: z.array(ReviewedItemSchema) }),
  z.object({ mode: z.literal("existing"), categoryId: z.string().min(1), items: z.array(ReviewedItemSchema) }),
]);

const ImportPayloadSchema = z.array(ReviewedCategorySchema);
export type ReviewedCategory = z.infer<typeof ReviewedCategorySchema>;

export async function importExtractedMenu(
  rawCategories: ReviewedCategory[]
): Promise<{ ok: true; categoriesCreated: number; itemsCreated: number } | { ok: false; error: string }> {
  const session = await requireFeatureAction("cardapio", "edit");
  const restaurantId = session.user.restaurantId;

  const parsed = ImportPayloadSchema.safeParse(rawCategories);
  if (!parsed.success) return { ok: false, error: "Dados de importação inválidos." };
  const categories = parsed.data;
  if (categories.length === 0) return { ok: false, error: "Nada pra importar." };

  // Nunca confia no que o cliente mandou: revalida em lote (não um
  // findFirst por item) que toda categoria/ambiente referenciado é mesmo
  // deste restaurante.
  const existingCategoryIds = categories
    .filter((c) => c.mode === "existing")
    .map((c) => c.categoryId);
  const environmentIds = Array.from(new Set(categories.flatMap((c) => c.items.map((i) => i.environmentId))));

  const [validCategories, validEnvironments] = await Promise.all([
    existingCategoryIds.length
      ? prisma.menuCategory.findMany({ where: { id: { in: existingCategoryIds }, restaurantId }, select: { id: true } })
      : Promise.resolve([]),
    environmentIds.length
      ? prisma.environment.findMany({ where: { id: { in: environmentIds }, restaurantId }, select: { id: true } })
      : Promise.resolve([]),
  ]);
  const validCategoryIdSet = new Set(validCategories.map((c) => c.id));
  const validEnvironmentIdSet = new Set(validEnvironments.map((e) => e.id));

  for (const category of categories) {
    if (category.mode === "existing" && !validCategoryIdSet.has(category.categoryId)) {
      return { ok: false, error: "Uma categoria selecionada não pertence a este restaurante." };
    }
    for (const item of category.items) {
      if (!validEnvironmentIdSet.has(item.environmentId)) {
        return { ok: false, error: "Um ambiente selecionado não pertence a este restaurante." };
      }
    }
  }

  let categoriesCreated = 0;
  let itemsCreated = 0;

  try {
    await prisma.$transaction(
      async (tx) => {
        let nextCategoryOrder = await tx.menuCategory.count({ where: { restaurantId } });

        for (const category of categories) {
          let categoryId: string;
          if (category.mode === "existing") {
            categoryId = category.categoryId;
          } else {
            const created = await tx.menuCategory.create({
              data: { name: category.name, restaurantId, order: nextCategoryOrder },
            });
            nextCategoryOrder++;
            categoryId = created.id;
            categoriesCreated++;
          }

          if (category.items.length === 0) continue;

          const itemOrderBase = await tx.menuItem.count({ where: { categoryId } });
          await tx.menuItem.createMany({
            data: category.items.map((item, index) => ({
              name: item.name,
              description: item.description || null,
              priceCents: Math.round(item.priceEuros * 100),
              environmentId: item.environmentId,
              categoryId,
              restaurantId,
              order: itemOrderBase + index,
            })),
          });
          itemsCreated += category.items.length;
        }
      },
      // o timeout padrão (5s) do Prisma pode estourar num cardápio grande
      // (muitas categorias/pratos, cada create() é uma ida ao banco)
      { timeout: 20000 }
    );
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Falha ao importar o cardápio." };
  }

  await logAudit({
    actorEmail: session.user.email!,
    actorRole: session.user.role,
    action: "menu.pdf_import",
    targetType: "Restaurant",
    targetId: restaurantId,
    details: `${categoriesCreated} categoria(s) nova(s), ${itemsCreated} prato(s)`,
  });
  revalidatePath("/admin/cardapio");
  return { ok: true, categoriesCreated, itemsCreated };
}
