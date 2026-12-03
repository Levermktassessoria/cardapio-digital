"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireRestaurantSession } from "@/lib/session";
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
  headingFont: string;
  decoration: string;
}[] = [
  {
    name: "Natal",
    seasonKey: "natal",
    primaryColor: "#be123c",
    secondaryColor: "#15803d",
    backgroundType: "GRADIENT",
    backgroundColor: "#fff1f5",
    backgroundColor2: "#ffe4e9",
    headingFont: "christmas_script",
    decoration: "natal",
  },
  {
    name: "Ano Novo",
    seasonKey: "ano-novo",
    primaryColor: "#d4af37",
    secondaryColor: "#111111",
    backgroundType: "GRADIENT",
    backgroundColor: "#0a0a0a",
    backgroundColor2: "#1f1f1f",
    headingFont: "new_year_elegant",
    decoration: "ano_novo",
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
}

export async function listThemesForGallery() {
  const session = await requireRestaurantSession();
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
  const session = await requireRestaurantSession();
  return prisma.menuTheme.findFirst({
    where: { id: themeId, restaurantId: session.user.restaurantId },
  });
}

// Usar um modelo: se for um modelo pronto da agência, copia pra uma linha
// própria do restaurante (pra ele editar sem afetar o original); se já for
// um tema próprio (ou já usado antes), só marca como ativo.
export async function applyTheme(themeId: string) {
  const session = await requireRestaurantSession();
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
        primaryColor: theme.primaryColor,
        secondaryColor: theme.secondaryColor,
        backgroundType: theme.backgroundType,
        backgroundColor: theme.backgroundColor,
        backgroundColor2: theme.backgroundColor2,
        backgroundImageUrl: theme.backgroundImageUrl,
        headingFont: theme.headingFont,
        decoration: theme.decoration,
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

export async function createBlankTheme(name: string) {
  const session = await requireRestaurantSession();
  const theme = await prisma.menuTheme.create({
    data: {
      restaurantId: session.user.restaurantId,
      isPreset: false,
      name: name.trim() || "Meu modelo",
    },
  });
  await prisma.restaurant.update({
    where: { id: session.user.restaurantId },
    data: { activeMenuThemeId: theme.id },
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
    headingFont: string;
    decoration: string;
  }
) {
  const session = await requireRestaurantSession();
  await prisma.menuTheme.updateMany({
    where: { id: themeId, restaurantId: session.user.restaurantId },
    data: {
      name: data.name.trim() || "Meu modelo",
      primaryColor: data.primaryColor,
      secondaryColor: data.secondaryColor,
      backgroundType: data.backgroundType,
      backgroundColor: data.backgroundColor,
      backgroundColor2: data.backgroundColor2 || null,
      headingFont: data.headingFont,
      decoration: data.decoration,
    },
  });
  revalidateThemePaths();
}

export async function setThemeBackgroundImage(themeId: string, url: string | null) {
  const session = await requireRestaurantSession();
  await prisma.menuTheme.updateMany({
    where: { id: themeId, restaurantId: session.user.restaurantId },
    data: { backgroundImageUrl: url },
  });
  revalidateThemePaths();
}

// Volta pro cardápio padrão, sem nenhum tema — o tema em si continua
// existindo (reversível, pode reativar depois).
export async function deactivateTheme() {
  const session = await requireRestaurantSession();
  await prisma.restaurant.update({
    where: { id: session.user.restaurantId },
    data: { activeMenuThemeId: null },
  });
  revalidateThemePaths();
}

export async function deleteTheme(themeId: string) {
  const session = await requireRestaurantSession();
  await prisma.restaurant.updateMany({
    where: { id: session.user.restaurantId, activeMenuThemeId: themeId },
    data: { activeMenuThemeId: null },
  });
  await prisma.menuTheme.deleteMany({
    where: { id: themeId, restaurantId: session.user.restaurantId },
  });
  revalidateThemePaths();
}
