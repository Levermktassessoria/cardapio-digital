"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { MenuTheme } from "@prisma/client";
import { applyTheme, createBlankTheme, deactivateTheme, deleteTheme } from "@/lib/actions/menu-themes";
import { headingFontClassName } from "@/lib/fonts";
import { PhoneMockup } from "@/components/PhoneMockup";
import { MenuView, type Category, type FeaturedGroupView } from "@/app/r/[slug]/m/[tableCode]/MenuView";
import { resolveTheme } from "@/lib/theme-resolve";

// resolveTheme() é puro (sem Prisma), por isso dá pra importar aqui direto
// — sem precisar duplicar a conversão como antes. Sem tema sazonal ainda
// (null), então o resultado é só o layout/modelo em si.
function toMenuThemeView(theme: MenuTheme) {
  return resolveTheme(theme, null)!;
}

function themeBackground(theme: MenuTheme): React.CSSProperties {
  if (theme.backgroundType === "GRADIENT") {
    return { background: `linear-gradient(135deg, ${theme.backgroundColor}, ${theme.backgroundColor2 || theme.backgroundColor})` };
  }
  if (theme.backgroundType === "IMAGE" && theme.backgroundImageUrl) {
    return { backgroundImage: `url(${theme.backgroundImageUrl})`, backgroundSize: "cover", backgroundPosition: "center" };
  }
  return { backgroundColor: theme.backgroundColor };
}

function ThemeCard({
  theme,
  isActive,
  onUse,
  onPreview,
  onDelete,
  editHref,
  pending,
}: {
  theme: MenuTheme;
  isActive: boolean;
  onUse: () => void;
  onPreview: () => void;
  onDelete?: () => void;
  // Só nos modelos próprios (não presets) — abre o editor direto nesse
  // modelo, pra não precisar escolher um pronto do zero pra mudar algo.
  editHref?: string;
  pending: boolean;
}) {
  return (
    <div className="overflow-hidden rounded-xl border bg-white">
      <button
        onClick={onPreview}
        className="flex h-28 w-full items-center justify-center p-3"
        style={themeBackground(theme)}
      >
        <span
          className={`text-xl font-bold ${headingFontClassName(theme.productTitleFont)}`}
          style={{ color: theme.primaryColor }}
        >
          {theme.name}
        </span>
      </button>
      <div className="flex items-center justify-between gap-2 p-3">
        <div>
          <p className="text-sm font-medium text-neutral-900">{theme.name}</p>
          {isActive && <p className="text-xs text-green-700">Ativo no cardápio agora</p>}
        </div>
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
          <button onClick={onPreview} className="text-xs text-neutral-500 underline">
            Ver modelo
          </button>
          {editHref && (
            <Link href={editHref} className="text-xs text-neutral-500 underline">
              Editar
            </Link>
          )}
          {onDelete && (
            <button onClick={onDelete} disabled={pending} className="text-xs text-red-600 disabled:opacity-60">
              Excluir
            </button>
          )}
          <button
            onClick={onUse}
            disabled={pending || isActive}
            className="rounded-lg bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-60"
          >
            {isActive ? "Em uso" : "Usar este modelo"}
          </button>
        </div>
      </div>
    </div>
  );
}

export function ModelosGalleryClient({
  presets,
  own,
  activeMenuThemeId,
  restaurant,
  categories,
  featuredGroups,
}: {
  presets: MenuTheme[];
  own: MenuTheme[];
  activeMenuThemeId: string | null;
  restaurant: {
    slug: string;
    id: string;
    name: string;
    brandColor: string;
    logoUrl: string | null;
    googleReviewUrl: string | null;
    address: string | null;
    openingHoursText: string | null;
  };
  categories: Category[];
  featuredGroups: FeaturedGroupView[];
}) {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [previewTheme, setPreviewTheme] = useState<MenuTheme | null>(null);
  // Modelos de LAYOUT (Estiloso/Luxo/Clássico) têm layoutKey; os sazonais
  // (Natal, Carnaval...) não — vão em seções separadas na galeria.
  const layoutPresets = presets.filter((theme) => theme.layoutKey);
  const seasonalPresets = presets.filter((theme) => !theme.layoutKey);

  async function handleUse(themeId: string) {
    setPendingId(themeId);
    const ownThemeId = await applyTheme(themeId);
    setPendingId(null);
    setPreviewTheme(null);
    router.refresh();
    router.push(`/admin/cardapio/modelos/${ownThemeId}`);
  }

  async function handleDelete(themeId: string) {
    setPendingId(themeId);
    await deleteTheme(themeId);
    setPendingId(null);
    router.refresh();
  }

  async function handleDeactivate() {
    setPendingId("deactivate");
    await deactivateTheme();
    setPendingId(null);
    router.refresh();
  }

  async function handleCreateBlank() {
    if (!newName.trim()) return;
    setCreating(true);
    const themeId = await createBlankTheme(newName);
    setCreating(false);
    setNewName("");
    router.push(`/admin/cardapio/modelos/${themeId}`);
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-white p-4">
        <div>
          <p className="text-sm font-medium text-neutral-900">
            {activeMenuThemeId ? "Um modelo está ativo no seu cardápio." : "Nenhum modelo ativo — cardápio no visual padrão."}
          </p>
          <p className="text-xs text-neutral-500">
            Clique na imagem do modelo pra ver como fica antes de usar. Escolher “Usar este modelo” substitui o visual
            sem mexer nos pratos, preços ou categorias.
          </p>
        </div>
        {activeMenuThemeId && (
          <button
            onClick={handleDeactivate}
            disabled={pendingId === "deactivate"}
            className="shrink-0 rounded-lg border px-3 py-1.5 text-sm font-medium text-neutral-700 disabled:opacity-60"
          >
            Voltar pro padrão (sem tema)
          </button>
        )}
      </div>

      <div>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-neutral-500">Modelos de layout</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {layoutPresets.map((theme) => (
            <ThemeCard
              key={theme.id}
              theme={theme}
              isActive={false}
              pending={pendingId === theme.id}
              onUse={() => handleUse(theme.id)}
              onPreview={() => setPreviewTheme(theme)}
            />
          ))}
        </div>
      </div>

      <div>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-neutral-500">
          Modelos prontos (sazonais)
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {seasonalPresets.map((theme) => (
            <ThemeCard
              key={theme.id}
              theme={theme}
              isActive={false}
              pending={pendingId === theme.id}
              onUse={() => handleUse(theme.id)}
              onPreview={() => setPreviewTheme(theme)}
            />
          ))}
        </div>
      </div>

      <div>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-neutral-500">Meus modelos</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {own.map((theme) => (
            <ThemeCard
              key={theme.id}
              theme={theme}
              isActive={theme.id === activeMenuThemeId}
              pending={pendingId === theme.id}
              onUse={() => handleUse(theme.id)}
              onPreview={() => setPreviewTheme(theme)}
              onDelete={() => handleDelete(theme.id)}
              editHref={`/admin/cardapio/modelos/${theme.id}`}
            />
          ))}
          <div className="flex flex-col justify-center gap-2 rounded-xl border border-dashed bg-white p-4">
            <p className="text-sm font-medium text-neutral-700">+ Criar modelo do zero</p>
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Nome do modelo (ex: Verão, Dia dos Namorados)"
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
            <button
              onClick={handleCreateBlank}
              disabled={creating || !newName.trim()}
              className="rounded-lg bg-neutral-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-60"
            >
              {creating ? "Criando..." : "Criar e editar"}
            </button>
          </div>
          {own.length === 0 && (
            <p className="text-xs text-neutral-400 sm:col-span-2 lg:col-span-1">
              Ainda sem modelos próprios — use um modelo pronto acima (ele vira uma cópia sua, editável) ou crie um do
              zero.
            </p>
          )}
        </div>
      </div>

      {previewTheme && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setPreviewTheme(null)}
        >
          <div className="max-h-[95vh] overflow-y-auto rounded-2xl bg-white p-5" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="font-medium text-neutral-900">{previewTheme.name}</p>
              <button onClick={() => setPreviewTheme(null)} className="text-neutral-500">
                ✕
              </button>
            </div>
            <PhoneMockup>
              <MenuView
                embedded
                previewMode
                restaurantSlug={restaurant.slug}
                restaurantId={restaurant.id}
                restaurantName={restaurant.name}
                brandColor={restaurant.brandColor}
                logoUrl={restaurant.logoUrl}
                googleReviewUrl={restaurant.googleReviewUrl}
                tableCode="preview"
                categories={categories}
                theme={toMenuThemeView(previewTheme)}
                featuredGroups={featuredGroups}
                address={restaurant.address}
                openingHoursText={restaurant.openingHoursText}
              />
            </PhoneMockup>
            <button
              onClick={() => handleUse(previewTheme.id)}
              disabled={pendingId === previewTheme.id || previewTheme.id === activeMenuThemeId}
              className="mt-4 w-full rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
            >
              {previewTheme.id === activeMenuThemeId ? "Já em uso" : "Usar este modelo"}
            </button>
            {!previewTheme.isPreset && (
              <Link
                href={`/admin/cardapio/modelos/${previewTheme.id}`}
                className="mt-2 block w-full rounded-lg border px-4 py-2 text-center text-sm font-medium text-neutral-700"
              >
                Editar este modelo
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
