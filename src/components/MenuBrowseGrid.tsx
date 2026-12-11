"use client";

import { useMemo, useState } from "react";
import { formatCents } from "@/lib/money";
import { resolveMenuDisplayStyle } from "@/lib/menu-display-style";
import { ThemeBanner } from "@/components/ThemeBanner";
import { HeroEstiloso, HeroLuxo, HeroClassico } from "@/components/MenuHeroes";
import { t, type Lang } from "@/lib/i18n";
import type { ResolvedTheme } from "@/lib/theme-resolve";
import type {
  Category,
  MenuItemView,
  MenuTagView,
  FeaturedGroupView,
  TrFn,
} from "@/app/r/[slug]/m/[tableCode]/MenuView";

export function TagBadges({ tags, tr, color }: { tags: MenuTagView[]; tr: TrFn; color: string }) {
  if (tags.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {tags.map((tag) => {
        const description = tag.description ? tr("MenuTag", tag.id, "description", tag.description) : null;
        return (
          <span
            key={tag.id}
            title={description ?? undefined}
            className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium"
            style={{ color }}
          >
            {tr("MenuTag", tag.id, "name", tag.name)}
            {description && <span className="ml-1 text-amber-500">ⓘ</span>}
          </span>
        );
      })}
    </div>
  );
}

// Banner/hero do cardápio — HeroEstiloso/Luxo/Classico (restaurante com
// layout escolhido), senão ThemeBanner (tema sem layout), senão um header
// simples (sem tema nenhum). Sempre visível (não depende de aba nenhuma) —
// por isso é um componente à parte de MenuBrowseGrid (que já é tab-gated
// por quem chama). Mesmo componente usado pelo cardápio de mesa
// (MenuView.tsx) e pelo de takeaway (TakeawayView.tsx).
export function MenuThemedBanner({
  theme,
  restaurantName,
  logoUrl,
  brandColor,
  address = null,
  openingHoursText = null,
  fallbackSubtitle,
  categories,
  lang,
  tr,
  onSeeMenu,
}: {
  theme: ResolvedTheme | null | undefined;
  restaurantName: string;
  logoUrl: string | null;
  brandColor: string;
  address?: string | null;
  openingHoursText?: string | null;
  // só aparece no header de fallback (sem tema nenhum) — ex. "Mesa: X" no
  // cardápio de mesa; o de takeaway não passa nada
  fallbackSubtitle?: string;
  categories: Category[];
  lang: Lang;
  tr: TrFn;
  onSeeMenu: () => void;
}) {
  const { accentColor, categoryFont } = resolveMenuDisplayStyle(theme, brandColor);
  const translatedBannerText = theme?.bannerText ? tr("MenuTheme", theme.id, "bannerText", theme.bannerText) : null;

  if (theme?.layoutKey) {
    const Hero = theme.layoutKey === "luxo" ? HeroLuxo : theme.layoutKey === "classico" ? HeroClassico : HeroEstiloso;
    return (
      <Hero
        restaurantName={restaurantName}
        logoUrl={logoUrl ?? null}
        accentColor={accentColor}
        secondaryColor={theme.secondaryColor}
        titleFont={categoryFont}
        bannerType={theme.bannerType}
        bannerText={translatedBannerText}
        bannerRibbonText={theme.bannerRibbonText}
        bannerImageUrls={theme.bannerImageUrls}
        bannerBackgroundColor={theme.bannerBackgroundColor}
        seeMenuLabel={t(lang, "hero_see_menu")}
        onSeeMenu={onSeeMenu}
        categoryNames={categories.map((c) => tr("MenuCategory", c.id, "name", c.name))}
        marqueeText={theme.marqueeText}
        address={address}
        openingHoursText={openingHoursText}
      />
    );
  }

  if (theme) {
    return (
      <ThemeBanner
        banner={{
          bannerType: theme.bannerType,
          bannerText: translatedBannerText,
          bannerImageUrls: theme.bannerImageUrls,
          primaryColor: accentColor,
          logoUrl: logoUrl ?? null,
          headingFontClassName: categoryFont,
        }}
        restaurantName={restaurantName}
      />
    );
  }

  return (
    <header className="relative px-4 py-5 text-white" style={{ backgroundColor: accentColor }}>
      <h1 className="text-xl font-semibold">{restaurantName}</h1>
      {fallbackSubtitle && <p className="text-sm opacity-80">{fallbackSubtitle}</p>}
    </header>
  );
}

// Busca → filtro de tags dietéticas → vitrines de destaque → chips de
// categoria → grid de produtos (card por tema) — mesmo componente usado
// pelo cardápio de mesa (MenuView.tsx) e pelo de takeaway
// (TakeawayView.tsx), pra nunca divergir visualmente entre os dois.
// Extraído de MenuView.tsx; a lógica de carrinho/mesa/pedido nunca entrou
// aqui — só "navegar e escolher um prato" (o callback onItemSelect entrega
// o resto pra quem chamou). O banner (sempre visível, nunca depende de
// aba) fica em MenuThemedBanner, acima.
export function MenuBrowseGrid({
  theme,
  brandColor,
  categories,
  featuredGroups,
  lang,
  tr,
  onItemSelect,
  embedded = false,
  children,
}: {
  theme: ResolvedTheme | null | undefined;
  brandColor: string;
  categories: Category[];
  featuredGroups: FeaturedGroupView[];
  lang: Lang;
  tr: TrFn;
  onItemSelect: (item: MenuItemView) => void;
  embedded?: boolean;
  children?: React.ReactNode;
}) {
  const {
    accentColor,
    categoryFont,
    productFont,
    descriptionFont,
    cardStyle,
    productTitleColorOnPage,
    productTitleColorOnCard,
    descriptionColorOnPage,
    descriptionColorOnCard,
    tagTextColor,
    filterTextColor,
    categoryTitleColor,
    layoutKey,
    sectionIsCentered,
  } = resolveMenuDisplayStyle(theme, brandColor);

  const [activeCategory, setActiveCategory] = useState(categories[0]?.id);
  const [search, setSearch] = useState("");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    categories.forEach((c) => c.items.forEach((i) => i.dietaryTags.forEach((tag) => set.add(tag))));
    return Array.from(set);
  }, [categories]);

  // Cada grupo de destaque já vem filtrado (do servidor) só com os que
  // estão no horário ativo agora — aqui só juntamos os pratos que apontam
  // pra cada um. O prato nunca sai da categoria de verdade dele; isso é só
  // uma segunda vitrine em cima do mesmo item (mesmo id, mesmo preço).
  const featuredShelves = useMemo(() => {
    const allItems = categories.flatMap((c) => c.items);
    return featuredGroups
      .map((group) => ({ group, items: allItems.filter((item) => item.featuredGroupId === group.id).slice(0, 8) }))
      .filter((shelf) => shelf.items.length > 0);
  }, [categories, featuredGroups]);

  const activeFeaturedGroupIds = useMemo(() => new Set(featuredGroups.map((g) => g.id)), [featuredGroups]);

  const isFiltering = search.trim().length > 0 || selectedTags.length > 0;

  const filteredCategories = useMemo(() => {
    if (!isFiltering) return categories;
    const query = search.trim().toLowerCase();
    return categories
      .map((category) => ({
        ...category,
        items: category.items.filter((item) => {
          const matchesQuery =
            query.length === 0 ||
            item.name.toLowerCase().includes(query) ||
            (item.description ?? "").toLowerCase().includes(query) ||
            tr("MenuItem", item.id, "name", item.name).toLowerCase().includes(query);
          const matchesTags = selectedTags.every((tag) => item.dietaryTags.includes(tag));
          return matchesQuery && matchesTags;
        }),
      }))
      .filter((category) => category.items.length > 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categories, isFiltering, search, selectedTags, lang]);

  function toggleTag(tag: string) {
    setSelectedTags((prev) => (prev.includes(tag) ? prev.filter((x) => x !== tag) : [...prev, tag]));
  }

  function scrollToCategory(id: string) {
    setActiveCategory(id);
    document.getElementById(`cat-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function categoryChipClassName() {
    if (layoutKey === "estiloso")
      return `shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold uppercase tracking-wide ${categoryFont}`;
    if (layoutKey === "luxo") return "shrink-0 border-0 px-3 py-1.5 text-xs font-medium uppercase tracking-[0.14em]";
    return "shrink-0 rounded-full border px-3 py-1.5 text-sm font-medium";
  }
  function categoryChipStyle(isActive: boolean): React.CSSProperties {
    if (layoutKey === "luxo") {
      return isActive ? { color: accentColor, boxShadow: `inset 0 -1px ${accentColor}` } : { color: filterTextColor };
    }
    return isActive
      ? { backgroundColor: accentColor, borderColor: accentColor, color: "white" }
      : { borderColor: `${filterTextColor}4d`, color: filterTextColor };
  }
  function sectionHeadingClassName() {
    if (layoutKey === "estiloso") return `text-lg font-extrabold uppercase ${categoryFont}`;
    if (layoutKey === "luxo") return `text-2xl font-medium italic ${categoryFont}`;
    if (layoutKey === "classico") return `text-xl font-normal ${categoryFont}`;
    return `text-lg font-semibold ${categoryFont}`;
  }
  function sectionHeadingStyle(): React.CSSProperties {
    if (theme?.categoryTitleColor) return { color: theme.categoryTitleColor };
    if (layoutKey === "classico") return { color: accentColor };
    return { color: categoryTitleColor };
  }

  function ItemCard({ item }: { item: MenuItemView }) {
    const badge = (item.featuredGroupId !== null && activeFeaturedGroupIds.has(item.featuredGroupId)) || item.promotionTitle;
    const badgeLabel = item.promotionTitle
      ? tr("Promotion", item.promotionId ?? "", "title", item.promotionTitle)
      : t(lang, "badge_bestseller");
    const badgeColor = item.promotionTitle ? item.promotionBadgeColor ?? accentColor : accentColor;
    const name = tr("MenuItem", item.id, "name", item.name);
    const description = item.description ? tr("MenuItem", item.id, "description", item.description) : null;

    if (cardStyle === "overlay") {
      return (
        <button
          onClick={() => onItemSelect(item)}
          className="relative block aspect-[3/4] w-full overflow-hidden rounded-2xl text-left shadow-sm transition active:scale-[0.98]"
        >
          {item.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={item.imageUrl} alt={name} className="absolute inset-0 h-full w-full object-cover" />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center bg-neutral-200 text-3xl text-neutral-400">
              🍽️
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
          {badge && (
            <span
              className="absolute left-2 top-2 rounded-full px-2 py-0.5 text-[11px] font-semibold text-white shadow"
              style={{ backgroundColor: badgeColor }}
            >
              {badgeLabel}
            </span>
          )}
          <div className="absolute inset-x-0 bottom-0 flex flex-col gap-0.5 p-3 text-white">
            {item.tags.length > 0 && <TagBadges tags={item.tags} tr={tr} color={tagTextColor} />}
            <p className={`line-clamp-1 text-sm font-semibold drop-shadow ${productFont}`}>{name}</p>
            {!item.isRodizioIncluded && (
              <div className="flex items-baseline gap-1.5">
                <span className="text-sm font-semibold drop-shadow">{formatCents(item.finalPriceCents)}</span>
                {item.finalPriceCents !== item.priceCents && (
                  <span className="text-xs text-white/70 line-through">{formatCents(item.priceCents)}</span>
                )}
              </div>
            )}
          </div>
        </button>
      );
    }

    if (cardStyle === "lista") {
      return (
        <button
          onClick={() => onItemSelect(item)}
          className="grid w-full grid-cols-[minmax(0,1fr)_72px] items-center gap-4 border-b py-4 text-left last:border-b-0"
          style={{ borderColor: "rgba(0,0,0,0.1)" }}
        >
          <div className="min-w-0">
            <div className="flex items-baseline gap-2">
              <span className={`font-semibold ${productFont}`} style={{ color: productTitleColorOnPage }}>
                {name}
              </span>
              <span className="h-0 flex-1 border-b border-dotted" style={{ borderColor: `${accentColor}99` }} />
              {!item.isRodizioIncluded && (
                <span className="shrink-0 whitespace-nowrap font-semibold" style={{ color: accentColor }}>
                  {item.finalPriceCents !== item.priceCents && (
                    <span className="mr-1 text-xs font-normal text-neutral-400 line-through">
                      {formatCents(item.priceCents)}
                    </span>
                  )}
                  {formatCents(item.finalPriceCents)}
                </span>
              )}
            </div>
            {description && (
              <p
                className={`mt-1 line-clamp-2 text-sm font-light ${descriptionFont}`}
                style={{ color: descriptionColorOnPage }}
              >
                {description}
              </p>
            )}
            {(badge || item.tags.length > 0) && (
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                {badge && (
                  <span
                    className="rounded-full px-2 py-0.5 text-[11px] font-semibold text-white"
                    style={{ backgroundColor: badgeColor }}
                  >
                    {badgeLabel}
                  </span>
                )}
                {item.tags.length > 0 && <TagBadges tags={item.tags} tr={tr} color={tagTextColor} />}
              </div>
            )}
          </div>
          <div className="h-[72px] w-[72px] shrink-0 overflow-hidden rounded-full border bg-neutral-100">
            {item.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={item.imageUrl} alt={name} className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-xl text-neutral-300">🍽️</div>
            )}
          </div>
        </button>
      );
    }

    return (
      <button
        onClick={() => onItemSelect(item)}
        className="flex flex-col overflow-hidden rounded-2xl border bg-white text-left shadow-sm transition active:scale-[0.98]"
      >
        <div className="relative aspect-square w-full bg-neutral-100">
          {item.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={item.imageUrl} alt={name} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-3xl text-neutral-300">
              🍽️
            </div>
          )}
          {badge && (
            <span
              className="absolute left-2 top-2 rounded-full px-2 py-0.5 text-[11px] font-semibold text-white shadow"
              style={{ backgroundColor: badgeColor }}
            >
              {badgeLabel}
            </span>
          )}
        </div>
        <div className="flex flex-1 flex-col gap-1 p-3">
          {item.tags.length > 0 && <TagBadges tags={item.tags} tr={tr} color={tagTextColor} />}
          <p className={`line-clamp-1 text-sm font-medium ${productFont}`} style={{ color: productTitleColorOnCard }}>
            {name}
          </p>
          {description && (
            <p className={`line-clamp-2 text-xs ${descriptionFont}`} style={{ color: descriptionColorOnCard }}>
              {description}
            </p>
          )}
          {!item.isRodizioIncluded && (
            <div className="mt-auto flex items-baseline gap-1.5 pt-1">
              <span className="font-semibold" style={{ color: accentColor }}>
                {formatCents(item.finalPriceCents)}
              </span>
              {item.finalPriceCents !== item.priceCents && (
                <span className="text-xs text-neutral-400 line-through">
                  {formatCents(item.priceCents)}
                </span>
              )}
            </div>
          )}
        </div>
      </button>
    );
  }

  return (
    <>
      <div className={theme ? "space-y-2 p-4" : "space-y-2 border-b p-4"}>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t(lang, "search_placeholder")}
          // text-base (16px), não text-sm: abaixo de 16px o iOS dá zoom
          // automático ao focar o campo — e às vezes não volta sozinho
          className="w-full rounded-full border px-4 py-2 text-base"
        />
        {allTags.length > 0 && (
          <div className="flex gap-2 overflow-x-auto">
            {allTags.map((tag) => (
              <button
                key={tag}
                onClick={() => toggleTag(tag)}
                className="shrink-0 rounded-full border px-3 py-1 text-xs font-medium capitalize"
                style={
                  selectedTags.includes(tag)
                    ? { backgroundColor: accentColor, borderColor: accentColor, color: "white" }
                    : { borderColor: `${filterTextColor}4d`, color: filterTextColor }
                }
              >
                {tr("DietaryTag", tag, "label", tag)}
              </button>
            ))}
          </div>
        )}
      </div>

      {!isFiltering &&
        featuredShelves.map(({ group, items }) => {
          const shelfTitle = tr("FeaturedGroup", group.id, "name", group.name);
          const shelfDescription = group.description
            ? tr("FeaturedGroup", group.id, "description", group.description)
            : null;
          return (
            <div key={group.id} className={theme ? "p-4" : "border-b p-4"}>
              <div className={sectionIsCentered ? "grid justify-items-center gap-1 text-center" : undefined}>
                <h2 className={sectionHeadingClassName()} style={sectionHeadingStyle()}>
                  {shelfTitle}
                </h2>
                {shelfDescription && (
                  <p
                    className={`mb-3 text-xs ${sectionIsCentered ? "italic" : ""}`}
                    style={{ color: descriptionColorOnPage }}
                  >
                    {shelfDescription}
                  </p>
                )}
              </div>
              <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
                {items.map((item) => (
                  <div key={item.id} className="w-40 shrink-0">
                    <ItemCard item={item} />
                  </div>
                ))}
              </div>
            </div>
          );
        })}

      {!isFiltering && (
        <div className={`flex gap-2 overflow-x-auto px-4 py-2 ${theme ? "" : "border-b"}`}>
          {categories.map((category) => (
            <button
              key={category.id}
              onClick={() => scrollToCategory(category.id)}
              className={categoryChipClassName()}
              style={categoryChipStyle(activeCategory === category.id)}
            >
              {tr("MenuCategory", category.id, "name", category.name)}
              {category.isActiveNow && (
                <span
                  className="ml-1.5 text-[10px] font-semibold"
                  style={{
                    color:
                      activeCategory === category.id ? (layoutKey === "luxo" ? accentColor : "white") : accentColor,
                  }}
                >
                  • agora
                </span>
              )}
            </button>
          ))}
        </div>
      )}

      <main className="space-y-8 p-4">
        {filteredCategories.map((category) => (
          <section key={category.id} id={`cat-${category.id}`} className="scroll-mt-28">
            <div className={sectionIsCentered ? "grid justify-items-center gap-1 text-center" : "flex items-center gap-3"}>
              <h2 className={`mb-1 ${sectionHeadingClassName()}`} style={sectionHeadingStyle()}>
                {tr("MenuCategory", category.id, "name", category.name)}
              </h2>
              {layoutKey === "estiloso" && <span className="mb-1 h-[2px] flex-1" style={{ backgroundColor: "#e5e5e5" }} />}
              {layoutKey === "luxo" && (
                <span
                  className="mb-1 h-px w-28"
                  style={{ background: `linear-gradient(90deg, transparent, ${accentColor}, transparent)` }}
                />
              )}
            </div>
            {category.description && (
              <p
                className={`mb-3 text-xs ${sectionIsCentered ? "italic" : ""}`}
                style={{ color: descriptionColorOnPage }}
              >
                {tr("MenuCategory", category.id, "description", category.description)}
              </p>
            )}
            <div
              className={`mt-3 grid gap-3 ${
                embedded || cardStyle === "lista" ? "grid-cols-1" : "grid-cols-2 sm:grid-cols-3"
              }`}
            >
              {category.items.map((item) => (
                <ItemCard key={item.id} item={item} />
              ))}
            </div>
          </section>
        ))}

        {isFiltering && filteredCategories.length === 0 && (
          <p className="text-center text-sm text-neutral-500">{t(lang, "no_results")}</p>
        )}

        {children}
      </main>
    </>
  );
}
