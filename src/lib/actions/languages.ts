"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireFeatureAction } from "@/lib/session";
import { translateBatch } from "@/lib/translate";
import { checkAiUsageLimit, recordAiUsage, countAiUsageThisMonth } from "@/lib/ai-usage";
import type { Lang } from "@/lib/i18n";

const LANGUAGE_LABEL: Record<Lang, string> = {
  pt: "português",
  en: "inglês",
  es: "espanhol",
  fr: "francês",
};

function revalidateAll() {
  revalidatePath("/admin/configuracoes");
  revalidatePath("/admin/configuracoes/idiomas");
  revalidatePath("/admin/cardapio");
}

type TextRef = { key: string; text: string };

async function collectTranslatableTexts(restaurantId: string): Promise<TextRef[]> {
  const [categories, items, tags, groups, options, promotions, featuredGroups, restaurant] = await Promise.all([
    prisma.menuCategory.findMany({ where: { restaurantId }, select: { id: true, name: true, description: true } }),
    prisma.menuItem.findMany({
      where: { restaurantId },
      select: { id: true, name: true, description: true, dietaryTags: true },
    }),
    prisma.menuTag.findMany({ where: { restaurantId }, select: { id: true, name: true, description: true } }),
    prisma.modifierGroup.findMany({ where: { restaurantId }, select: { id: true, name: true } }),
    prisma.modifierOption.findMany({ where: { group: { restaurantId } }, select: { id: true, name: true } }),
    prisma.promotion.findMany({ where: { restaurantId }, select: { id: true, title: true } }),
    prisma.featuredGroup.findMany({ where: { restaurantId }, select: { id: true, name: true, description: true } }),
    prisma.restaurant.findUnique({
      where: { id: restaurantId },
      select: {
        welcomeTitle: true,
        welcomeMenuButtonText: true,
        welcomeReviewButtonText: true,
        welcomeInstagramButtonText: true,
        welcomeWifiButtonText: true,
        activeMenuTheme: { select: { id: true, bannerText: true } },
      },
    }),
  ]);

  const texts: TextRef[] = [];
  const push = (entityType: string, entityId: string, field: string, text: string | null) => {
    if (text && text.trim()) texts.push({ key: `${entityType}:${entityId}:${field}`, text });
  };

  categories.forEach((c) => {
    push("MenuCategory", c.id, "name", c.name);
    push("MenuCategory", c.id, "description", c.description);
  });
  const dietaryTagValues = new Set<string>();
  items.forEach((i) => {
    push("MenuItem", i.id, "name", i.name);
    push("MenuItem", i.id, "description", i.description);
    (i.dietaryTags ?? "")
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean)
      .forEach((t) => dietaryTagValues.add(t));
  });
  // tags dietéticas são texto livre repetido em vários pratos (ex.:
  // "vegetariano") — traduz cada valor distinto uma vez só, não por prato
  dietaryTagValues.forEach((value) => push("DietaryTag", value, "label", value));
  tags.forEach((tag) => {
    push("MenuTag", tag.id, "name", tag.name);
    push("MenuTag", tag.id, "description", tag.description);
  });
  groups.forEach((g) => push("ModifierGroup", g.id, "name", g.name));
  options.forEach((o) => push("ModifierOption", o.id, "name", o.name));
  promotions.forEach((p) => push("Promotion", p.id, "title", p.title));
  featuredGroups.forEach((g) => {
    push("FeaturedGroup", g.id, "name", g.name);
    push("FeaturedGroup", g.id, "description", g.description);
  });

  if (restaurant) {
    push("Restaurant", restaurantId, "welcomeTitle", restaurant.welcomeTitle);
    push("Restaurant", restaurantId, "welcomeMenuButtonText", restaurant.welcomeMenuButtonText);
    push("Restaurant", restaurantId, "welcomeReviewButtonText", restaurant.welcomeReviewButtonText);
    push("Restaurant", restaurantId, "welcomeInstagramButtonText", restaurant.welcomeInstagramButtonText);
    push("Restaurant", restaurantId, "welcomeWifiButtonText", restaurant.welcomeWifiButtonText);
    if (restaurant.activeMenuTheme) {
      push("MenuTheme", restaurant.activeMenuTheme.id, "bannerText", restaurant.activeMenuTheme.bannerText);
    }
  }

  return texts;
}

async function translateAndStore(restaurantId: string, language: Lang) {
  const texts = await collectTranslatableTexts(restaurantId);
  if (texts.length === 0) return;

  const translated = await translateBatch(texts, LANGUAGE_LABEL[language]);

  const writes = texts
    .map(({ key }) => {
      const value = translated[key];
      if (!value) return null;
      const [entityType, entityId, field] = key.split(":");
      return { entityType, entityId, field, value };
    })
    .filter((w): w is { entityType: string; entityId: string; field: string; value: string } => w !== null);

  for (const w of writes) {
    await prisma.translation.upsert({
      where: {
        restaurantId_entityType_entityId_field_language: {
          restaurantId,
          entityType: w.entityType,
          entityId: w.entityId,
          field: w.field,
          language,
        },
      },
      create: { restaurantId, entityType: w.entityType, entityId: w.entityId, field: w.field, language, text: w.value },
      update: { text: w.value },
    });
  }
}

export async function listLanguageStatus() {
  const session = await requireFeatureAction("configuracoes", "view");
  const restaurantId = session.user.restaurantId;
  const [restaurant, used] = await Promise.all([
    prisma.restaurant.findUnique({
      where: { id: restaurantId },
      select: { enabledLanguages: true, translationGenerateLimitPerMonth: true },
    }),
    countAiUsageThisMonth(restaurantId, "TRANSLATION_GENERATE"),
  ]);
  return {
    enabledLanguages: (restaurant?.enabledLanguages ?? []) as Lang[],
    apiConfigured: !!process.env.ANTHROPIC_API_KEY,
    usage: { used, limit: restaurant?.translationGenerateLimitPerMonth ?? 0 },
  };
}

export async function acquireLanguage(language: Lang): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await requireFeatureAction("configuracoes", "edit");
  const restaurantId = session.user.restaurantId;

  const usage = await checkAiUsageLimit(restaurantId, "TRANSLATION_GENERATE");
  if (!usage.ok) return { ok: false, error: usage.error };

  await translateAndStore(restaurantId, language);
  await recordAiUsage(restaurantId, "TRANSLATION_GENERATE");

  const restaurant = await prisma.restaurant.findUnique({
    where: { id: restaurantId },
    select: { enabledLanguages: true },
  });
  const next = Array.from(new Set([...(restaurant?.enabledLanguages ?? []), language]));
  await prisma.restaurant.update({ where: { id: restaurantId }, data: { enabledLanguages: next } });
  revalidateAll();
  return { ok: true };
}

export async function refreshTranslations(language: Lang): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await requireFeatureAction("configuracoes", "edit");
  const restaurantId = session.user.restaurantId;

  const usage = await checkAiUsageLimit(restaurantId, "TRANSLATION_GENERATE");
  if (!usage.ok) return { ok: false, error: usage.error };

  await translateAndStore(restaurantId, language);
  await recordAiUsage(restaurantId, "TRANSLATION_GENERATE");
  revalidateAll();
  return { ok: true };
}

export async function removeLanguage(language: Lang) {
  const session = await requireFeatureAction("configuracoes", "edit");
  const restaurantId = session.user.restaurantId;
  const restaurant = await prisma.restaurant.findUnique({
    where: { id: restaurantId },
    select: { enabledLanguages: true },
  });
  const next = (restaurant?.enabledLanguages ?? []).filter((l) => l !== language);
  await prisma.restaurant.update({ where: { id: restaurantId }, data: { enabledLanguages: next } });
  revalidateAll();
}

export async function listTranslationsForReview(language: Lang) {
  const session = await requireFeatureAction("configuracoes", "edit");
  const restaurantId = session.user.restaurantId;

  const [translations, categories, items, tags, groups, options, promotions, featuredGroups] = await Promise.all([
    prisma.translation.findMany({ where: { restaurantId, language } }),
    prisma.menuCategory.findMany({ where: { restaurantId }, select: { id: true, name: true, description: true } }),
    prisma.menuItem.findMany({
      where: { restaurantId },
      select: { id: true, name: true, description: true, dietaryTags: true },
    }),
    prisma.menuTag.findMany({ where: { restaurantId }, select: { id: true, name: true, description: true } }),
    prisma.modifierGroup.findMany({ where: { restaurantId }, select: { id: true, name: true } }),
    prisma.modifierOption.findMany({ where: { group: { restaurantId } }, select: { id: true, name: true } }),
    prisma.promotion.findMany({ where: { restaurantId }, select: { id: true, title: true } }),
    prisma.featuredGroup.findMany({ where: { restaurantId }, select: { id: true, name: true, description: true } }),
  ]);

  const map = new Map(translations.map((tr) => [`${tr.entityType}:${tr.entityId}:${tr.field}`, tr.text]));
  const rows: {
    entityType: string;
    entityId: string;
    field: string;
    original: string;
    translated: string;
    group: string;
  }[] = [];
  const add = (entityType: string, entityId: string, field: string, original: string | null, group: string) => {
    if (!original || !original.trim()) return;
    rows.push({
      entityType,
      entityId,
      field,
      original,
      translated: map.get(`${entityType}:${entityId}:${field}`) ?? "",
      group,
    });
  };

  categories.forEach((c) => {
    add("MenuCategory", c.id, "name", c.name, "Categorias");
    add("MenuCategory", c.id, "description", c.description, "Categorias");
  });
  const dietaryTagValues = new Set<string>();
  items.forEach((i) => {
    add("MenuItem", i.id, "name", i.name, "Pratos");
    add("MenuItem", i.id, "description", i.description, "Pratos");
    (i.dietaryTags ?? "")
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean)
      .forEach((t) => dietaryTagValues.add(t));
  });
  dietaryTagValues.forEach((value) => add("DietaryTag", value, "label", value, "Tags dietéticas (vegetariano, etc.)"));
  tags.forEach((tag) => {
    add("MenuTag", tag.id, "name", tag.name, "Tags");
    add("MenuTag", tag.id, "description", tag.description, "Tags");
  });
  groups.forEach((g) => add("ModifierGroup", g.id, "name", g.name, "Modificadores"));
  options.forEach((o) => add("ModifierOption", o.id, "name", o.name, "Modificadores"));
  promotions.forEach((p) => add("Promotion", p.id, "title", p.title, "Promoções"));
  featuredGroups.forEach((g) => {
    add("FeaturedGroup", g.id, "name", g.name, "Grupos de destaque");
    add("FeaturedGroup", g.id, "description", g.description, "Grupos de destaque");
  });

  return rows;
}

export async function updateTranslation(
  entityType: string,
  entityId: string,
  field: string,
  language: Lang,
  text: string
) {
  const session = await requireFeatureAction("configuracoes", "edit");
  const restaurantId = session.user.restaurantId;
  await prisma.translation.upsert({
    where: { restaurantId_entityType_entityId_field_language: { restaurantId, entityType, entityId, field, language } },
    create: { restaurantId, entityType, entityId, field, language, text },
    update: { text },
  });
  revalidateAll();
}
