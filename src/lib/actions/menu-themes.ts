"use server";

import { revalidatePath } from "next/cache";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireFeatureAction } from "@/lib/session";
import { logAudit } from "@/lib/audit";

function revalidateThemePaths() {
  revalidatePath("/admin/cardapio/modelos");
  revalidatePath("/admin/cardapio");
}

const PRESETS: {
  name: string;
  seasonKey: string;
  primaryColor: string;
  secondaryColor: string;
  backgroundType: string;
  backgroundColor: string;
  backgroundColor2: string;
  categoryTitleFont: string;
  productTitleFont: string;
  descriptionFont: string;
  cardStyle: string;
  decoration: string;
  bannerType: string;
  bannerText: string;
}[] = [
  {
    name: "Natal",
    seasonKey: "natal",
    primaryColor: "#be123c",
    secondaryColor: "#15803d",
    backgroundType: "GRADIENT",
    backgroundColor: "#fff1f5",
    backgroundColor2: "#ffe4e9",
    categoryTitleFont: "christmas_script",
    productTitleFont: "christmas_script",
    descriptionFont: "default",
    cardStyle: "overlay",
    decoration: "natal",
    bannerType: "text",
    bannerText: "Feliz Natal 🎄",
  },
  {
    name: "Ano Novo",
    seasonKey: "ano-novo",
    primaryColor: "#d4af37",
    secondaryColor: "#f8fafc",
    backgroundType: "GRADIENT",
    backgroundColor: "#0a0a0a",
    backgroundColor2: "#1f1f1f",
    categoryTitleFont: "new_year_elegant",
    productTitleFont: "new_year_elegant",
    descriptionFont: "default",
    cardStyle: "overlay",
    decoration: "ano_novo",
    bannerType: "text",
    bannerText: "Feliz Ano Novo ✨",
  },
  {
    name: "Páscoa",
    seasonKey: "pascoa",
    primaryColor: "#a855f7",
    secondaryColor: "#f59e0b",
    backgroundType: "GRADIENT",
    backgroundColor: "#faf5ff",
    backgroundColor2: "#fef9c3",
    categoryTitleFont: "easter_soft",
    productTitleFont: "easter_soft",
    descriptionFont: "default",
    cardStyle: "classic",
    decoration: "pascoa",
    bannerType: "text",
    bannerText: "Feliz Páscoa 🐰",
  },
  {
    name: "Carnaval",
    seasonKey: "carnaval",
    primaryColor: "#db2777",
    secondaryColor: "#eab308",
    backgroundType: "GRADIENT",
    backgroundColor: "#fdf4ff",
    backgroundColor2: "#fff7ed",
    categoryTitleFont: "carnival_fun",
    productTitleFont: "carnival_fun",
    descriptionFont: "default",
    cardStyle: "overlay",
    decoration: "carnaval",
    bannerType: "text",
    bannerText: "É Carnaval! 🎉",
  },
];

// Modelos de LAYOUT (estrutura visual base, sempre ativa via
// activeMenuThemeId) — diferente dos temas sazonais acima, que são uma
// camada aplicada por cima via activeSeasonalThemeId. bannerImageUrls fica
// vazio de propósito: as fotos reais são o dono do restaurante que sobe.
const LAYOUT_PRESETS: {
  name: string;
  layoutKey: string;
  primaryColor: string;
  secondaryColor: string;
  backgroundType: string;
  backgroundColor: string;
  backgroundColor2?: string;
  categoryTitleFont: string;
  productTitleFont: string;
  descriptionFont: string;
  cardStyle: string;
  bannerType: string;
  bannerText: string;
}[] = [
  {
    name: "Estiloso",
    layoutKey: "estiloso",
    primaryColor: "#ff5a36",
    secondaryColor: "#ffd23f",
    backgroundType: "COLOR",
    backgroundColor: "#141414",
    categoryTitleFont: "syne",
    productTitleFont: "syne",
    descriptionFont: "manrope",
    cardStyle: "overlay",
    bannerType: "carousel",
    bannerText: "Comida de verdade, servida com atitude",
  },
  {
    name: "Luxo",
    layoutKey: "luxo",
    primaryColor: "#c9a96e",
    secondaryColor: "#7c5c3b",
    backgroundType: "GRADIENT",
    backgroundColor: "#100e0b",
    backgroundColor2: "#1c1812",
    categoryTitleFont: "cormorant",
    productTitleFont: "cormorant",
    descriptionFont: "jost",
    cardStyle: "lista",
    bannerType: "carousel",
    bannerText: "Uma experiência à mesa, sem pressa",
  },
  {
    name: "Clássico",
    layoutKey: "classico",
    primaryColor: "#1f4d3a",
    secondaryColor: "#8c2232",
    backgroundType: "COLOR",
    backgroundColor: "#faf6ee",
    categoryTitleFont: "dmSerif",
    productTitleFont: "dmSerif",
    descriptionFont: "lora",
    cardStyle: "classic",
    bannerType: "carousel",
    bannerText: "Cozinha portuguesa de sempre, feita com tempo",
  },
];

// Garante que os modelos prontos da agência existem — roda sempre que a
// Central de Modelos é aberta, idempotente (não duplica se já existirem).
export async function ensurePresetThemes() {
  for (const preset of PRESETS) {
    const existing = await prisma.menuTheme.findFirst({
      where: { isPreset: true, seasonKey: preset.seasonKey },
    });
    if (!existing) {
      await prisma.menuTheme.create({ data: { ...preset, isPreset: true } });
    }
  }
  for (const preset of LAYOUT_PRESETS) {
    const existing = await prisma.menuTheme.findFirst({
      where: { isPreset: true, layoutKey: preset.layoutKey },
    });
    if (!existing) {
      await prisma.menuTheme.create({ data: { ...preset, isPreset: true } });
    }
  }
}

export async function listThemesForGallery() {
  const session = await requireFeatureAction("cardapio", "view");
  const [presets, own, restaurant] = await Promise.all([
    prisma.menuTheme.findMany({ where: { isPreset: true }, orderBy: { createdAt: "asc" } }),
    prisma.menuTheme.findMany({
      where: { restaurantId: session.user.restaurantId },
      orderBy: { createdAt: "desc" },
    }),
    prisma.restaurant.findUnique({
      where: { id: session.user.restaurantId },
      select: { activeMenuThemeId: true },
    }),
  ]);
  return { presets, own, activeMenuThemeId: restaurant?.activeMenuThemeId ?? null };
}

export async function getOwnTheme(themeId: string) {
  const session = await requireFeatureAction("cardapio", "view");
  return prisma.menuTheme.findFirst({
    where: { id: themeId, restaurantId: session.user.restaurantId },
  });
}

// Pra pré-visualizar antes de usar — pode ser um modelo pronto (de qualquer
// restaurante) ou um próprio; só não deixa ver modelo de outro restaurante.
export async function getThemeForPreview(themeId: string) {
  const session = await requireFeatureAction("cardapio", "view");
  const theme = await prisma.menuTheme.findUnique({ where: { id: themeId } });
  if (!theme) return null;
  if (!theme.isPreset && theme.restaurantId !== session.user.restaurantId) return null;
  return theme;
}

// Usar um modelo: se for um modelo pronto da agência, copia pra uma linha
// própria do restaurante (pra ele editar sem afetar o original); se já for
// um tema próprio (ou já usado antes), só marca como ativo.
export async function applyTheme(themeId: string) {
  const session = await requireFeatureAction("cardapio", "edit");
  const theme = await prisma.menuTheme.findUnique({ where: { id: themeId } });
  if (!theme) throw new Error("Modelo não encontrado");
  if (theme.restaurantId && theme.restaurantId !== session.user.restaurantId) {
    throw new Error("Modelo não pertence a este restaurante");
  }

  let ownThemeId = theme.id;
  if (theme.isPreset) {
    const clone = await prisma.menuTheme.create({
      data: {
        restaurantId: session.user.restaurantId,
        isPreset: false,
        name: theme.name,
        seasonKey: theme.seasonKey,
        layoutKey: theme.layoutKey,
        layoutOverrides: theme.layoutOverrides as Prisma.InputJsonValue | undefined,
        bannerRibbonText: theme.bannerRibbonText,
        marqueeText: theme.marqueeText,
        categoryTitleColor: theme.categoryTitleColor,
        productTitleColor: theme.productTitleColor,
        descriptionColor: theme.descriptionColor,
        tagTextColor: theme.tagTextColor,
        bannerBackgroundColor: theme.bannerBackgroundColor,
        filterTextColor: theme.filterTextColor,
        primaryColor: theme.primaryColor,
        secondaryColor: theme.secondaryColor,
        backgroundType: theme.backgroundType,
        backgroundColor: theme.backgroundColor,
        backgroundColor2: theme.backgroundColor2,
        backgroundImageUrl: theme.backgroundImageUrl,
        categoryTitleFont: theme.categoryTitleFont,
        productTitleFont: theme.productTitleFont,
        descriptionFont: theme.descriptionFont,
        cardStyle: theme.cardStyle,
        decoration: theme.decoration,
        bannerType: theme.bannerType,
        bannerText: theme.bannerText,
        bannerImageUrls: theme.bannerImageUrls,
      },
    });
    ownThemeId = clone.id;
  }

  await prisma.restaurant.update({
    where: { id: session.user.restaurantId },
    data: { activeMenuThemeId: ownThemeId },
  });
  await logAudit({
    actorEmail: session.user.email!,
    actorRole: session.user.role,
    action: "menu_theme.use",
    targetType: "MenuTheme",
    targetId: ownThemeId,
    details: theme.name,
  });
  revalidateThemePaths();
  return ownThemeId;
}

// Criar um modelo do zero é só um rascunho — nunca troca o que está em uso
// sozinho. Só vira ativo se o dono clicar em "Usar este modelo" depois.
export async function createBlankTheme(name: string) {
  const session = await requireFeatureAction("cardapio", "edit");
  const theme = await prisma.menuTheme.create({
    data: {
      restaurantId: session.user.restaurantId,
      isPreset: false,
      name: name.trim() || "Meu modelo",
    },
  });
  revalidateThemePaths();
  return theme.id;
}

export async function updateTheme(
  themeId: string,
  data: {
    name: string;
    primaryColor: string;
    secondaryColor: string;
    backgroundType: "COLOR" | "GRADIENT" | "IMAGE";
    backgroundColor: string;
    backgroundColor2: string;
    categoryTitleFont: string;
    productTitleFont: string;
    descriptionFont: string;
    cardStyle: string;
    decoration: string;
    bannerType: string;
    bannerText: string;
    marqueeText: string;
    categoryTitleColor: string | null;
    productTitleColor: string | null;
    descriptionColor: string | null;
    tagTextColor: string | null;
    bannerBackgroundColor: string | null;
    filterTextColor: string | null;
  }
) {
  const session = await requireFeatureAction("cardapio", "edit");
  await prisma.menuTheme.updateMany({
    where: { id: themeId, restaurantId: session.user.restaurantId },
    data: {
      name: data.name.trim() || "Meu modelo",
      primaryColor: data.primaryColor,
      secondaryColor: data.secondaryColor,
      backgroundType: data.backgroundType,
      backgroundColor: data.backgroundColor,
      backgroundColor2: data.backgroundColor2 || null,
      categoryTitleFont: data.categoryTitleFont,
      productTitleFont: data.productTitleFont,
      descriptionFont: data.descriptionFont,
      cardStyle: data.cardStyle,
      decoration: data.decoration,
      bannerType: data.bannerType,
      bannerText: data.bannerText.trim() || null,
      marqueeText: data.marqueeText.trim() || null,
      categoryTitleColor: data.categoryTitleColor,
      productTitleColor: data.productTitleColor,
      descriptionColor: data.descriptionColor,
      tagTextColor: data.tagTextColor,
      bannerBackgroundColor: data.bannerBackgroundColor,
      filterTextColor: data.filterTextColor,
    },
  });
  revalidateThemePaths();
}

export async function setThemeBackgroundImage(themeId: string, url: string | null) {
  const session = await requireFeatureAction("cardapio", "edit");
  await prisma.menuTheme.updateMany({
    where: { id: themeId, restaurantId: session.user.restaurantId },
    data: { backgroundImageUrl: url },
  });
  revalidateThemePaths();
}

export async function addThemeBannerImage(themeId: string, url: string) {
  const session = await requireFeatureAction("cardapio", "edit");
  const theme = await prisma.menuTheme.findFirst({
    where: { id: themeId, restaurantId: session.user.restaurantId },
  });
  if (!theme) throw new Error("Modelo não encontrado");
  await prisma.menuTheme.update({
    where: { id: themeId },
    data: { bannerImageUrls: { push: url } },
  });
  revalidateThemePaths();
}

export async function removeThemeBannerImage(themeId: string, url: string) {
  const session = await requireFeatureAction("cardapio", "edit");
  const theme = await prisma.menuTheme.findFirst({
    where: { id: themeId, restaurantId: session.user.restaurantId },
  });
  if (!theme) throw new Error("Modelo não encontrado");
  await prisma.menuTheme.update({
    where: { id: themeId },
    data: { bannerImageUrls: theme.bannerImageUrls.filter((u) => u !== url) },
  });
  revalidateThemePaths();
}

// Volta pro cardápio padrão, sem nenhum tema — o tema em si continua
// existindo (reversível, pode reativar depois).
export async function deactivateTheme() {
  const session = await requireFeatureAction("cardapio", "edit");
  await prisma.restaurant.update({
    where: { id: session.user.restaurantId },
    data: { activeMenuThemeId: null },
  });
  revalidateThemePaths();
}

export async function deleteTheme(themeId: string) {
  const session = await requireFeatureAction("cardapio", "edit");
  await prisma.restaurant.updateMany({
    where: { id: session.user.restaurantId, activeMenuThemeId: themeId },
    data: { activeMenuThemeId: null },
  });
  await prisma.menuTheme.deleteMany({
    where: { id: themeId, restaurantId: session.user.restaurantId },
  });
  revalidateThemePaths();
}
