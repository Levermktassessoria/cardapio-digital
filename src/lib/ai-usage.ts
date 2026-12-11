import { prisma } from "@/lib/prisma";

// Protege o custo da chave Anthropic compartilhada da agência — cada
// restaurante tem um limite mensal por tipo de uso (ver
// Restaurant.pdfImportLimitPerMonth/translationGenerateLimitPerMonth).
// Contagem via AiUsageEvent (um registro por uso), nunca um contador que
// precisa ser resetado manualmente todo mês.
export type AiUsageKind = "PDF_IMPORT" | "TRANSLATION_GENERATE";

const KIND_LABEL: Record<AiUsageKind, string> = {
  PDF_IMPORT: "importações de PDF",
  TRANSLATION_GENERATE: "atualizações de idioma",
};

function startOfCurrentMonth(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1);
}

export async function countAiUsageThisMonth(restaurantId: string, kind: AiUsageKind): Promise<number> {
  return prisma.aiUsageEvent.count({
    where: { restaurantId, kind, createdAt: { gte: startOfCurrentMonth() } },
  });
}

// Confere o limite ANTES de rodar a ação de IA — devolve `{ ok: false }`
// com uma mensagem pronta pra mostrar ao dono, sem nunca invocar a IA.
export async function checkAiUsageLimit(
  restaurantId: string,
  kind: AiUsageKind
): Promise<{ ok: true; used: number; limit: number } | { ok: false; error: string; used: number; limit: number }> {
  const restaurant = await prisma.restaurant.findUnique({
    where: { id: restaurantId },
    select: { pdfImportLimitPerMonth: true, translationGenerateLimitPerMonth: true },
  });
  const limit =
    kind === "PDF_IMPORT" ? restaurant?.pdfImportLimitPerMonth ?? 0 : restaurant?.translationGenerateLimitPerMonth ?? 0;
  const used = await countAiUsageThisMonth(restaurantId, kind);

  if (used >= limit) {
    return {
      ok: false,
      used,
      limit,
      error: `Limite de ${limit} ${KIND_LABEL[kind]} neste mês atingido. Fale com a agência pra aumentar.`,
    };
  }
  return { ok: true, used, limit };
}

// Chamar só DEPOIS que a ação de IA já rodou com sucesso — nunca registra
// uso de uma chamada que falhou.
export async function recordAiUsage(restaurantId: string, kind: AiUsageKind): Promise<void> {
  await prisma.aiUsageEvent.create({ data: { restaurantId, kind } });
}
