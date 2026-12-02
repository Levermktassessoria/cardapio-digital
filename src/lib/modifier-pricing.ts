export type ModifierPricingMode = "ADDITIVE" | "ABSOLUTE";

// Opção ADDITIVE soma ao preço do prato (extras/upsell, ex.: "+ bacon").
// Opção ABSOLUTE substitui o preço do prato (tamanho/variante, ex.: cada
// tamanho já tem seu preço final) — se alguma opção ABSOLUTE for escolhida,
// o preço base do prato é ignorado e usa-se a soma das opções ABSOLUTE
// escolhidas no lugar dele.
export function computeUnitPriceCents(
  baseCents: number,
  modifiers: { priceCentsSnapshot: number; pricingModeSnapshot: ModifierPricingMode }[]
): number {
  const absolute = modifiers.filter((m) => m.pricingModeSnapshot === "ABSOLUTE");
  const additive = modifiers.filter((m) => m.pricingModeSnapshot !== "ABSOLUTE");

  const basePortion =
    absolute.length > 0 ? absolute.reduce((sum, m) => sum + m.priceCentsSnapshot, 0) : baseCents;
  const extra = additive.reduce((sum, m) => sum + m.priceCentsSnapshot, 0);

  return basePortion + extra;
}
