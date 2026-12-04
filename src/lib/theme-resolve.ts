// Mescla um tema de LAYOUT (Estiloso/Luxo/Clássico/criado do zero) com um
// tema SAZONAL opcional (ex.: Natal) ligado por cima dele — pura, sem
// Prisma, pra poder rodar tanto no servidor (cardápio público, preview)
// quanto no navegador (mockup ao vivo do editor e da galeria).
//
// Regra: o sazonal nunca troca o layout em si (estrutura, fontes, card
// style continuam do layout) — só sobrepõe cores (via layoutOverrides,
// escolhidas pela chave do layout ativo) e sempre troca decoration/
// bannerText/bannerRibbonText pelos do próprio sazonal.

export type ThemeRow = {
  id: string;
  primaryColor: string;
  secondaryColor: string;
  backgroundType: string;
  backgroundColor: string;
  backgroundColor2: string | null;
  backgroundImageUrl: string | null;
  categoryTitleFont: string;
  productTitleFont: string;
  descriptionFont: string;
  cardStyle: string;
  decoration: string;
  bannerType: string;
  bannerText: string | null;
  bannerImageUrls: string[];
  layoutKey: string | null;
  layoutOverrides: unknown;
  bannerRibbonText: string | null;
  marqueeText: string | null;
  categoryTitleColor: string | null;
  productTitleColor: string | null;
  descriptionColor: string | null;
  tagTextColor: string | null;
  bannerBackgroundColor: string | null;
  filterTextColor: string | null;
};

export type ResolvedTheme = {
  id: string;
  primaryColor: string;
  secondaryColor: string;
  backgroundType: "COLOR" | "GRADIENT" | "IMAGE";
  backgroundColor: string;
  backgroundColor2: string | null;
  backgroundImageUrl: string | null;
  categoryTitleFont: string;
  productTitleFont: string;
  descriptionFont: string;
  cardStyle: string;
  decoration: string;
  bannerType: "logo" | "text" | "carousel";
  bannerText: string | null;
  bannerImageUrls: string[];
  layoutKey: string | null;
  bannerRibbonText: string | null;
  marqueeText: string | null;
  categoryTitleColor: string | null;
  productTitleColor: string | null;
  descriptionColor: string | null;
  tagTextColor: string | null;
  bannerBackgroundColor: string | null;
  filterTextColor: string | null;
};

type ColorOverrides = Partial<
  Pick<
    ThemeRow,
    | "primaryColor"
    | "secondaryColor"
    | "backgroundType"
    | "backgroundColor"
    | "backgroundColor2"
    | "backgroundImageUrl"
  >
>;

export function resolveTheme(layout: ThemeRow | null, seasonal: ThemeRow | null): ResolvedTheme | null {
  if (!layout) return null;

  const overridesByLayout = (seasonal?.layoutOverrides ?? null) as Record<string, ColorOverrides> | null;
  const overrides = seasonal && layout.layoutKey ? overridesByLayout?.[layout.layoutKey] : undefined;

  return {
    id: layout.id,
    primaryColor: overrides?.primaryColor ?? layout.primaryColor,
    secondaryColor: overrides?.secondaryColor ?? layout.secondaryColor,
    backgroundType: (overrides?.backgroundType ?? layout.backgroundType) as "COLOR" | "GRADIENT" | "IMAGE",
    backgroundColor: overrides?.backgroundColor ?? layout.backgroundColor,
    backgroundColor2: overrides?.backgroundColor2 ?? layout.backgroundColor2,
    backgroundImageUrl: overrides?.backgroundImageUrl ?? layout.backgroundImageUrl,
    categoryTitleFont: layout.categoryTitleFont,
    productTitleFont: layout.productTitleFont,
    descriptionFont: layout.descriptionFont,
    cardStyle: layout.cardStyle,
    decoration: seasonal ? seasonal.decoration : layout.decoration,
    bannerType: layout.bannerType as "logo" | "text" | "carousel",
    bannerText: seasonal ? seasonal.bannerText : layout.bannerText,
    bannerImageUrls: layout.bannerImageUrls,
    layoutKey: layout.layoutKey,
    bannerRibbonText: seasonal ? seasonal.bannerRibbonText : null,
    marqueeText: layout.marqueeText,
    categoryTitleColor: layout.categoryTitleColor,
    productTitleColor: layout.productTitleColor,
    descriptionColor: layout.descriptionColor,
    tagTextColor: layout.tagTextColor,
    bannerBackgroundColor: layout.bannerBackgroundColor,
    filterTextColor: layout.filterTextColor,
  };
}
