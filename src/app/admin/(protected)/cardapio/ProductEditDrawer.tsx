"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  clearItemModel,
  createMenuItem,
  deleteMenuItem,
  setItemBasics,
  setItemDiscount,
  setItemEnvironment,
  setItemFeaturedGroup,
  setItemImage,
  setItemModelGlb,
  setItemModelUsdz,
  setItemPrepTime,
  setItemTags,
  toggleItemAvailability,
} from "@/lib/actions/menu";
import { setItemRodizioTier } from "@/lib/actions/menus";
import { setItemCakeBuilder } from "@/lib/actions/cake-builder";
import { ModifierGroupsPanel } from "./ModifierGroupsPanel";
import { MenuTagsPanel } from "./MenuTagsPanel";
import { ItemMenusPanel } from "./ItemMenusPanel";

export type ProductItem = {
  id: string;
  name: string;
  description: string | null;
  priceCents: number;
  imageUrl: string | null;
  modelGlbUrl: string | null;
  modelUsdzUrl: string | null;
  isAvailable: boolean;
  featuredGroupId: string | null;
  dietaryTags: string | null;
  prepTimeMinutes: number;
  environmentId: string;
  discountType: string | null;
  discountValue: number | null;
  modifierGroupCount: number;
  rodizioTierMenuId?: string | null;
  categoryId?: string;
  isCakeBuilder?: boolean;
};

export function ProductEditDrawer({
  item,
  categoryId,
  menuId,
  environments,
  featuredGroups,
  rodizioTiers = [],
  cakeCategoryId = null,
  allowCakeBuilderToggle = false,
  onClose,
}: {
  item: ProductItem | null;
  categoryId: string;
  menuId: string;
  environments: { id: string; name: string }[];
  featuredGroups: { id: string; name: string }[];
  rodizioTiers?: { id: string; name: string }[];
  // Id da categoria de Bolos personalizados (ver CategoryCakeSettingsForm) —
  // nulo se nenhuma categoria estiver marcada ainda.
  cakeCategoryId?: string | null;
  // Só true vindo da página de Takeaway com o toggle geral ligado — ver
  // CardapioClient.allowCakeCategorySettings.
  allowCakeBuilderToggle?: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const [current, setCurrent] = useState<ProductItem | null>(item);
  const [name, setName] = useState(item?.name ?? "");
  const [description, setDescription] = useState(item?.description ?? "");
  const [priceEuros, setPriceEuros] = useState(item ? (item.priceCents / 100).toFixed(2) : "");
  const [prepTime, setPrepTime] = useState(String(item?.prepTimeMinutes ?? 15));
  const [environmentId, setEnvironmentId] = useState(item?.environmentId ?? environments[0]?.id ?? "");
  const [tags, setTags] = useState(item?.dietaryTags ?? "");
  const [hasDiscount, setHasDiscount] = useState(!!item?.discountType);
  const [discountType, setDiscountType] = useState<"PERCENT" | "FIXED">(
    (item?.discountType as "PERCENT" | "FIXED") ?? "PERCENT"
  );
  const [discountValue, setDiscountValue] = useState(
    item?.discountType === "PERCENT" ? String(item.discountValue ?? "") : item?.discountValue ? (item.discountValue / 100).toFixed(2) : ""
  );
  const [rodizioTierMenuId, setRodizioTierMenuId] = useState(item?.rodizioTierMenuId ?? null);
  const [rodizioTierError, setRodizioTierError] = useState<string | null>(null);
  const [isCakeBuilder, setIsCakeBuilder] = useState(item?.isCakeBuilder ?? false);
  const [cakeBuilderError, setCakeBuilderError] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState(item?.imageUrl ?? null);
  const [modelGlbUrl, setModelGlbUrl] = useState(item?.modelGlbUrl ?? null);
  const [modelUsdzUrl, setModelUsdzUrl] = useState(item?.modelUsdzUrl ?? null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showModifiers, setShowModifiers] = useState(false);
  const [showTags, setShowTags] = useState(false);
  const [showMenus, setShowMenus] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [modelGlbError, setModelGlbError] = useState<string | null>(null);
  const [modelUsdzError, setModelUsdzError] = useState<string | null>(null);
  const [confirmingRemove, setConfirmingRemove] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const glbInputRef = useRef<HTMLInputElement>(null);
  const usdzInputRef = useRef<HTMLInputElement>(null);

  const isCreate = !current;

  function refreshAndMaybeClose(close: boolean) {
    router.refresh();
    if (close) onClose();
  }

  async function handleCreate() {
    if (!name.trim() || !priceEuros.trim() || !environmentId) {
      setError("Preencha nome, preço e ambiente.");
      return;
    }
    setPending(true);
    setError(null);
    try {
      const created = await createMenuItem({
        categoryId,
        name: name.trim(),
        description,
        priceEuros,
        prepTimeMinutes: prepTime,
        environmentId,
        menuId,
      });
      setCurrent({
        id: created.id,
        name: created.name,
        description: created.description,
        priceCents: created.priceCents,
        imageUrl: created.imageUrl,
        modelGlbUrl: created.modelGlbUrl,
        modelUsdzUrl: created.modelUsdzUrl,
        isAvailable: created.isAvailable,
        featuredGroupId: created.featuredGroupId,
        dietaryTags: created.dietaryTags,
        prepTimeMinutes: created.prepTimeMinutes,
        environmentId: created.environmentId,
        discountType: created.discountType,
        discountValue: created.discountValue,
        modifierGroupCount: 0,
      });
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível criar o prato.");
    } finally {
      setPending(false);
    }
  }

  async function saveBasics() {
    if (!current) return;
    await setItemBasics(current.id, { name, description, priceEuros });
    router.refresh();
  }

  async function saveDiscount(enabled: boolean, type: "PERCENT" | "FIXED", value: string) {
    if (!current) return;
    if (!enabled) {
      await setItemDiscount(current.id, null);
    } else {
      await setItemDiscount(current.id, { discountType: type, discountValue: value });
    }
    router.refresh();
  }

  async function savePrepTime() {
    if (!current) return;
    await setItemPrepTime(current.id, prepTime);
    router.refresh();
  }

  async function saveTags() {
    if (!current) return;
    await setItemTags(current.id, tags);
    router.refresh();
  }

  async function changeEnvironment(value: string) {
    setEnvironmentId(value);
    if (!current) return;
    await setItemEnvironment(current.id, value);
    router.refresh();
  }

  async function toggleAvailable() {
    if (!current) return;
    const next = !current.isAvailable;
    setCurrent({ ...current, isAvailable: next });
    await toggleItemAvailability(current.id, next);
    router.refresh();
  }

  async function changeFeaturedGroup(featuredGroupId: string | null) {
    if (!current) return;
    setCurrent({ ...current, featuredGroupId });
    await setItemFeaturedGroup(current.id, featuredGroupId);
    router.refresh();
  }

  async function changeRodizioTier(value: string) {
    if (!current) return;
    const nextMenuId = value || null;
    const previous = rodizioTierMenuId;
    setRodizioTierMenuId(nextMenuId);
    setRodizioTierError(null);
    const result = await setItemRodizioTier(current.id, nextMenuId);
    if (!result.ok) {
      setRodizioTierMenuId(previous);
      setRodizioTierError(result.error);
      return;
    }
    router.refresh();
  }

  async function changeCakeBuilder(next: boolean) {
    if (!current) return;
    const previous = isCakeBuilder;
    setIsCakeBuilder(next);
    setCakeBuilderError(null);
    const result = await setItemCakeBuilder(current.id, next);
    if (!result.ok) {
      setIsCakeBuilder(previous);
      setCakeBuilderError(result.error);
      return;
    }
    router.refresh();
  }

  async function onFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !current) return;
    setUploadError(null);
    setPending(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Falha no upload");
      await setItemImage(current.id, data.url);
      setImageUrl(data.url);
      router.refresh();
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Falha no upload");
    } finally {
      setPending(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function onModelFileSelected(e: React.ChangeEvent<HTMLInputElement>, which: "glb" | "usdz") {
    const file = e.target.files?.[0];
    const inputRef = which === "glb" ? glbInputRef : usdzInputRef;
    const setModelError = which === "glb" ? setModelGlbError : setModelUsdzError;
    if (!file || !current) return;
    setModelError(null);
    setPending(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("kind", which === "glb" ? "model_glb" : "model_usdz");
      const res = await fetch("/api/upload", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Falha no upload");
      if (which === "glb") {
        await setItemModelGlb(current.id, data.url);
        setModelGlbUrl(data.url);
      } else {
        await setItemModelUsdz(current.id, data.url);
        setModelUsdzUrl(data.url);
      }
      router.refresh();
    } catch (err) {
      setModelError(err instanceof Error ? err.message : "Falha no upload");
    } finally {
      setPending(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function removeModel(which: "glb" | "usdz") {
    if (!current) return;
    await clearItemModel(current.id, which);
    if (which === "glb") setModelGlbUrl(null);
    else setModelUsdzUrl(null);
    router.refresh();
  }

  async function remove() {
    if (!current) return;
    setConfirmingRemove(false);
    await deleteMenuItem(current.id);
    refreshAndMaybeClose(true);
  }

  return (
    <div className="fixed inset-0 z-30 flex justify-end bg-black/40" onClick={onClose}>
      <div
        className="flex h-full w-full max-w-md flex-col overflow-y-auto bg-white p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-neutral-900">
            {isCreate ? "Novo prato" : "Editar produto"}
          </h2>
          <button onClick={onClose} className="text-neutral-500">
            ✕
          </button>
        </div>

        {!isCreate && (
          <div className="mb-4">
            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex h-28 w-28 items-center justify-center overflow-hidden rounded-xl bg-neutral-100 text-sm font-medium text-neutral-600"
            >
              {imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={imageUrl} alt={name} className="h-full w-full object-cover" />
              ) : (
                "Carregar foto"
              )}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={onFileSelected}
            />
            {uploadError && <p className="mt-1 text-xs text-red-600">{uploadError}</p>}

            <div className="mt-3 space-y-2">
              <div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => glbInputRef.current?.click()}
                    className="rounded-lg border px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
                  >
                    {modelGlbUrl ? "Trocar modelo 3D (.glb)" : "Carregar modelo 3D (.glb)"}
                  </button>
                  {modelGlbUrl && (
                    <button onClick={() => removeModel("glb")} className="text-xs text-red-600 hover:underline">
                      Remover
                    </button>
                  )}
                </div>
                <input
                  ref={glbInputRef}
                  type="file"
                  accept=".glb"
                  className="hidden"
                  onChange={(e) => onModelFileSelected(e, "glb")}
                />
                {modelGlbError && <p className="mt-1 text-xs text-red-600">{modelGlbError}</p>}
              </div>

              <div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => usdzInputRef.current?.click()}
                    className="rounded-lg border px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
                  >
                    {modelUsdzUrl ? "Trocar modelo pro iPhone (.usdz)" : "Carregar modelo pro iPhone (.usdz) — opcional"}
                  </button>
                  {modelUsdzUrl && (
                    <button onClick={() => removeModel("usdz")} className="text-xs text-red-600 hover:underline">
                      Remover
                    </button>
                  )}
                </div>
                <input
                  ref={usdzInputRef}
                  type="file"
                  accept=".usdz"
                  className="hidden"
                  onChange={(e) => onModelFileSelected(e, "usdz")}
                />
                {modelUsdzError && <p className="mt-1 text-xs text-red-600">{modelUsdzError}</p>}
              </div>
            </div>
          </div>
        )}

        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-sm text-neutral-600">Nome</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              onBlur={saveBasics}
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm text-neutral-600">Descrição</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              onBlur={saveBasics}
              rows={2}
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm text-neutral-600">Preço (€)</label>
            <input
              value={priceEuros}
              onChange={(e) => setPriceEuros(e.target.value)}
              onBlur={saveBasics}
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>

          {!isCreate && (
            <div className="rounded-lg border p-3">
              {!hasDiscount ? (
                <button
                  onClick={() => setHasDiscount(true)}
                  className="text-sm font-medium text-neutral-700"
                >
                  + Desconto
                </button>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-neutral-700">Desconto</span>
                    <button
                      onClick={() => {
                        setHasDiscount(false);
                        saveDiscount(false, discountType, discountValue);
                      }}
                      className="text-xs text-red-600"
                    >
                      Remover desconto
                    </button>
                  </div>
                  <div className="flex gap-2">
                    <select
                      value={discountType}
                      onChange={(e) => {
                        const t = e.target.value as "PERCENT" | "FIXED";
                        setDiscountType(t);
                        saveDiscount(true, t, discountValue);
                      }}
                      className="rounded-lg border px-2 py-1.5 text-sm"
                    >
                      <option value="PERCENT">%</option>
                      <option value="FIXED">€</option>
                    </select>
                    <input
                      value={discountValue}
                      onChange={(e) => setDiscountValue(e.target.value)}
                      onBlur={() => saveDiscount(true, discountType, discountValue)}
                      placeholder={discountType === "PERCENT" ? "ex: 10" : "ex: 2.00"}
                      className="flex-1 rounded-lg border px-3 py-1.5 text-sm"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          <div>
            <label className="mb-1 block text-sm text-neutral-600">Ambiente</label>
            <select
              value={environmentId}
              onChange={(e) => changeEnvironment(e.target.value)}
              className="w-full rounded-lg border px-3 py-2 text-sm"
            >
              {environments.map((env) => (
                <option key={env.id} value={env.id}>
                  {env.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm text-neutral-600">
              Tempo de preparo (min, 0 = bebida)
            </label>
            <input
              type="number"
              min={0}
              value={prepTime}
              onChange={(e) => setPrepTime(e.target.value)}
              onBlur={savePrepTime}
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm text-neutral-600">Tags (separadas por vírgula)</label>
            <input
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              onBlur={saveTags}
              placeholder="vegetariano, sem lactose..."
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>

          {!isCreate && current && (
            <>
              <div>
                <label className="mb-1 block text-sm text-neutral-600">Grupo de destaque</label>
                <select
                  value={current.featuredGroupId ?? ""}
                  onChange={(e) => changeFeaturedGroup(e.target.value || null)}
                  className={`w-full rounded-lg border px-3 py-2 text-sm ${
                    current.featuredGroupId ? "border-amber-500 text-amber-700" : "text-neutral-600"
                  }`}
                >
                  <option value="">Nenhum (não fica em destaque)</option>
                  {featuredGroups.map((group) => (
                    <option key={group.id} value={group.id}>
                      {group.name}
                    </option>
                  ))}
                </select>
              </div>

              {rodizioTiers.length > 0 && (
                <div>
                  <label className="mb-1 block text-sm text-neutral-600">
                    Produto de entrada de um nível de rodízio
                  </label>
                  <select
                    value={rodizioTierMenuId ?? ""}
                    onChange={(e) => changeRodizioTier(e.target.value)}
                    className={`w-full rounded-lg border px-3 py-2 text-sm ${
                      rodizioTierMenuId ? "border-amber-500 text-amber-700" : "text-neutral-600"
                    }`}
                  >
                    <option value="">Nenhum (produto normal)</option>
                    {rodizioTiers.map((tier) => (
                      <option key={tier.id} value={tier.id}>
                        {tier.name}
                      </option>
                    ))}
                  </select>
                  {rodizioTierError && <p className="mt-1 text-xs text-red-600">{rodizioTierError}</p>}
                  {rodizioTierMenuId && (
                    <p className="mt-1 text-xs text-neutral-500">
                      Ao ser pedido, libera o cardápio de peças desse nível pra mesa (depois do balcão aceitar).
                    </p>
                  )}
                </div>
              )}

              {allowCakeBuilderToggle && current.categoryId === cakeCategoryId && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
                  <label className="flex items-center gap-2 text-sm text-neutral-800">
                    <input
                      type="checkbox"
                      checked={isCakeBuilder}
                      onChange={(e) => changeCakeBuilder(e.target.checked)}
                    />
                    Bolo personalizável (abre o construtor visual)
                  </label>
                  {cakeBuilderError && <p className="mt-1 text-xs text-red-600">{cakeBuilderError}</p>}
                  {isCakeBuilder && (
                    <p className="mt-1 text-xs text-neutral-500">
                      Ao tocar neste produto, o cliente abre a tela de montar o bolo (massa, recheio,
                      andares, tamanho, sabor) em vez do modal normal — configure os 5 grupos de
                      modificador em &quot;Gerir modificadores&quot;.
                    </p>
                  )}
                </div>
              )}

              <button
                onClick={toggleAvailable}
                className="w-full rounded-lg border py-2 text-sm font-medium text-neutral-600"
              >
                {current.isAvailable ? "Disponível" : "Esgotado"}
              </button>

              <button
                onClick={() => setShowModifiers(true)}
                className="flex w-full items-center justify-between rounded-lg border px-3 py-2.5 text-sm"
              >
                <span className="font-medium text-neutral-700">Adicionar modificador</span>
                <span className="flex items-center gap-2">
                  <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs text-neutral-600">
                    {current.modifierGroupCount}
                  </span>
                  <span className="text-neutral-400">+</span>
                </span>
              </button>

              <button
                onClick={() => setShowTags(true)}
                className="flex w-full items-center justify-between rounded-lg border px-3 py-2.5 text-sm"
              >
                <span className="font-medium text-neutral-700">Tags do prato (ex: Picante, Sugestão)</span>
                <span className="text-neutral-400">+</span>
              </button>

              <button
                onClick={() => setShowMenus(true)}
                className="flex w-full items-center justify-between rounded-lg border px-3 py-2.5 text-sm"
              >
                <span className="font-medium text-neutral-700">Cardápios (onde esse prato aparece)</span>
                <span className="text-neutral-400">+</span>
              </button>

              <button
                onClick={() => setConfirmingRemove(true)}
                className="w-full rounded-lg border border-red-200 py-2 text-sm font-medium text-red-600"
              >
                Remover prato
              </button>
            </>
          )}
        </div>

        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

        {isCreate && (
          <button
            onClick={handleCreate}
            disabled={pending}
            className="mt-4 w-full rounded-lg bg-neutral-900 py-2.5 text-sm font-medium text-white disabled:opacity-60"
          >
            {pending ? "Criando..." : "Criar prato"}
          </button>
        )}

        {!isCreate && (
          <button onClick={onClose} className="mt-4 w-full rounded-lg bg-neutral-900 py-2.5 text-sm font-medium text-white">
            Concluído
          </button>
        )}
      </div>

      {showModifiers && current && (
        <ModifierGroupsPanel
          menuItemId={current.id}
          cakeBuilderEnabled={allowCakeBuilderToggle}
          onClose={() => {
            setShowModifiers(false);
            router.refresh();
          }}
        />
      )}

      {showTags && current && (
        <MenuTagsPanel
          menuItemId={current.id}
          onClose={() => {
            setShowTags(false);
            router.refresh();
          }}
        />
      )}

      {showMenus && current && (
        <ItemMenusPanel
          menuItemId={current.id}
          onClose={() => {
            setShowMenus(false);
            router.refresh();
          }}
        />
      )}

      {confirmingRemove && current && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={(e) => {
            e.stopPropagation();
            setConfirmingRemove(false);
          }}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white p-6 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-sm text-neutral-900">
              Remover <strong>{current.name}</strong> do cardápio?
            </p>
            <div className="mt-5 flex gap-2">
              <button
                onClick={() => setConfirmingRemove(false)}
                className="flex-1 rounded-lg border px-4 py-2 text-sm font-medium text-neutral-700"
              >
                Cancelar
              </button>
              <button
                onClick={remove}
                className="flex-1 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white"
              >
                Remover
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
