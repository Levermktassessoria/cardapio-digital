"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { MenuTheme } from "@prisma/client";
import { applyTheme, createBlankTheme, deactivateTheme, deleteTheme } from "@/lib/actions/menu-themes";
import { headingFontClassName } from "@/lib/fonts";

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
  onDelete,
  pending,
}: {
  theme: MenuTheme;
  isActive: boolean;
  onUse: () => void;
  onDelete?: () => void;
  pending: boolean;
}) {
  return (
    <div className="overflow-hidden rounded-xl border bg-white">
      <Link
        href={`/admin/cardapio/modelos/${theme.id}/preview`}
        className="flex h-28 items-center justify-center p-3"
        style={themeBackground(theme)}
      >
        <span
          className={`text-xl font-bold ${headingFontClassName(theme.productTitleFont)}`}
          style={{ color: theme.primaryColor }}
        >
          {theme.name}
        </span>
      </Link>
      <div className="flex items-center justify-between gap-2 p-3">
        <div>
          <p className="text-sm font-medium text-neutral-900">{theme.name}</p>
          {isActive && <p className="text-xs text-green-700">Ativo no cardápio agora</p>}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Link href={`/admin/cardapio/modelos/${theme.id}/preview`} className="text-xs text-neutral-500 underline">
            Ver modelo
          </Link>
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
}: {
  presets: MenuTheme[];
  own: MenuTheme[];
  activeMenuThemeId: string | null;
}) {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");

  async function handleUse(themeId: string) {
    setPendingId(themeId);
    const ownThemeId = await applyTheme(themeId);
    setPendingId(null);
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
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-neutral-500">
          Modelos prontos (sazonais)
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {presets.map((theme) => (
            <ThemeCard
              key={theme.id}
              theme={theme}
              isActive={false}
              pending={pendingId === theme.id}
              onUse={() => handleUse(theme.id)}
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
              onDelete={() => handleDelete(theme.id)}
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
    </div>
  );
}
