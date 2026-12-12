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
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ConfirmDialog";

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
    await deleteMenuItem(current.id);
    refreshAndMaybeClose(true);
  }

  return (
    <div className="fixed inset-0 z-30 flex justify-end bg-black/40" onClick={onClose}>
      <div
        className="flex h-full w-full max-w-md flex-col overflow-y-auto bg-surface p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-text">
            {isCreate ? "Novo prato" : "Editar produto"}
          </h2>
          <button onClick={onClose} className="text-text-muted">
            ✕
          </button>
        </div>

        {!isCreate && (
          <div className="mb-4">
            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex h-28 w-28 items-center justify-center overflow-hidden rounded-xl bg-bg text-sm font-medium text-text-muted"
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
            {uploadError && <p className="mt-1 text-xs text-danger">{uploadError}</p>}

            <div className="mt-3 space-y-2">
              <div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => glbInputRef.current?.click()}
                    className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-text hover:bg-bg"
                  >
                    {modelGlbUrl ? "Trocar modelo 3D (.glb)" : "Carregar modelo 3D (.glb)"}
                  </button>
                  {modelGlbUrl && (
                    <button onClick={() => removeModel("glb")} className="text-xs text-danger hover:underline">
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
                {modelGlbError && <p className="mt-1 text-xs text-danger">{modelGlbError}</p>}
              </div>

              <div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => usdzInputRef.current?.click()}
                    className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-text hover:bg-bg"
                  >
                    {modelUsdzUrl ? "Trocar modelo pro iPhone (.usdz)" : "Carregar modelo pro iPhone (.usdz) — opcional"}
                  </button>
                  {modelUsdzUrl && (
                    <button onClick={() => removeModel("usdz")} className="text-xs text-danger hover:underline">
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
                {modelUsdzError && <p className="mt-1 text-xs text-danger">{modelUsdzError}</p>}
              </div>
            </div>
          </div>
        )}

        <div className="space-y-3">
          <Input label="Nome" value={name} onChange={(e) => setName(e.target.value)} onBlur={saveBasics} />
          <div>
            <label className="mb-1 block text-sm text-text-muted">Descrição</label>
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} onBlur={saveBasics} rows={2} />
          </div>
          <Input label="Preço (€)" value={priceEuros} onChange={(e) => setPriceEuros(e.target.value)} onBlur={saveBasics} />

          {!isCreate && (
            <div className="rounded-lg border border-border p-3">
              {!hasDiscount ? (
                <button
                  onClick={() => setHasDiscount(true)}
                  className="text-sm font-medium text-text"
                >
                  + Desconto
                </button>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-text">Desconto</span>
                    <button
                      onClick={() => {
                        setHasDiscount(false);
                        saveDiscount(false, discountType, discountValue);
                      }}
                      className="text-xs text-danger"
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
                      className="rounded-lg border border-border-input bg-surface px-2 py-1.5 text-sm text-text"
                    >
                      <option value="PERCENT">%</option>
                      <option value="FIXED">€</option>
                    </select>
                    <Input
                      value={discountValue}
                      onChange={(e) => setDiscountValue(e.target.value)}
                      onBlur={() => saveDiscount(true, discountType, discountValue)}
                      placeholder={discountType === "PERCENT" ? "ex: 10" : "ex: 2.00"}
                      className="flex-1"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          <div>
            <label className="mb-1 block text-sm text-text-muted">Ambiente</label>
            <select
              value={environmentId}
              onChange={(e) => changeEnvironment(e.target.value)}
              className="w-full rounded-lg border border-border-input bg-surface px-3 py-2 text-sm text-text"
            >
              {environments.map((env) => (
                <option key={env.id} value={env.id}>
                  {env.name}
                </option>
              ))}
            </select>
          </div>

          <Input
            label="Tempo de preparo (min, 0 = bebida)"
            type="number"
            min={0}
            value={prepTime}
            onChange={(e) => setPrepTime(e.target.value)}
            onBlur={savePrepTime}
          />

          <Input
            label="Tags (separadas por vírgula)"
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            onBlur={saveTags}
            placeholder="vegetariano, sem lactose..."
          />

          {!isCreate && current && (
            <>
              <div>
                <label className="mb-1 block text-sm text-text-muted">Grupo de destaque</label>
                <select
                  value={current.featuredGroupId ?? ""}
                  onChange={(e) => changeFeaturedGroup(e.target.value || null)}
                  className={`w-full rounded-lg border bg-surface px-3 py-2 text-sm ${
                    current.featuredGroupId
                      ? "border-amber-500 text-amber-700 dark:text-amber-400"
                      : "border-border-input text-text"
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
                  <label className="mb-1 block text-sm text-text-muted">
                    Produto de entrada de um nível de rodízio
                  </label>
                  <select
                    value={rodizioTierMenuId ?? ""}
                    onChange={(e) => changeRodizioTier(e.target.value)}
                    className={`w-full rounded-lg border bg-surface px-3 py-2 text-sm ${
                      rodizioTierMenuId
                        ? "border-amber-500 text-amber-700 dark:text-amber-400"
                        : "border-border-input text-text"
                    }`}
                  >
                    <option value="">Nenhum (produto normal)</option>
                    {rodizioTiers.map((tier) => (
                      <option key={tier.id} value={tier.id}>
                        {tier.name}
                      </option>
                    ))}
                  </select>
                  {rodizioTierError && <p className="mt-1 text-xs text-danger">{rodizioTierError}</p>}
                  {rodizioTierMenuId && (
                    <p className="mt-1 text-xs text-text-muted">
                      Ao ser pedido, libera o cardápio de peças desse nível pra mesa (depois do balcão aceitar).
                    </p>
                  )}
                </div>
              )}

              {allowCakeBuilderToggle && current.categoryId === cakeCategoryId && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 dark:border-amber-800 dark:bg-amber-950">
                  <label className="flex items-center gap-2 text-sm text-amber-900 dark:text-amber-200">
                    <input
                      type="checkbox"
                      checked={isCakeBuilder}
                      onChange={(e) => changeCakeBuilder(e.target.checked)}
                    />
                    Bolo personalizável (abre o construtor visual)
                  </label>
                  {cakeBuilderError && <p className="mt-1 text-xs text-danger">{cakeBuilderError}</p>}
                  {isCakeBuilder && (
                    <p className="mt-1 text-xs text-amber-700 dark:text-amber-400">
                      Ao tocar neste produto, o cliente abre a tela de montar o bolo (massa, recheio,
                      andares, tamanho, sabor) em vez do modal normal — configure os 5 grupos de
                      modificador em &quot;Gerir modificadores&quot;.
                    </p>
                  )}
                </div>
              )}

              <button
                onClick={toggleAvailable}
                className="w-full rounded-lg border border-border py-2 text-sm font-medium text-text"
              >
                {current.isAvailable ? "Disponível" : "Esgotado"}
              </button>

              <button
                onClick={() => setShowModifiers(true)}
                className="flex w-full items-center justify-between rounded-lg border border-border px-3 py-2.5 text-sm"
              >
                <span className="font-medium text-text">Adicionar modificador</span>
                <span className="flex items-center gap-2">
                  <span className="rounded-full bg-bg px-2 py-0.5 text-xs text-text-muted">
                    {current.modifierGroupCount}
                  </span>
                  <span className="text-text-muted">+</span>
                </span>
              </button>

              <button
                onClick={() => setShowTags(true)}
                className="flex w-full items-center justify-between rounded-lg border border-border px-3 py-2.5 text-sm"
              >
                <span className="font-medium text-text">Tags do prato (ex: Picante, Sugestão)</span>
                <span className="text-text-muted">+</span>
              </button>

              <button
                onClick={() => setShowMenus(true)}
                className="flex w-full items-center justify-between rounded-lg border border-border px-3 py-2.5 text-sm"
              >
                <span className="font-medium text-text">Cardápios (onde esse prato aparece)</span>
                <span className="text-text-muted">+</span>
              </button>

              <button
                onClick={() => setConfirmingRemove(true)}
                className="w-full rounded-lg border border-danger/40 py-2 text-sm font-medium text-danger"
              >
                Remover prato
              </button>
            </>
          )}
        </div>

        {error && <p className="mt-3 text-sm text-danger">{error}</p>}

        {isCreate && (
          <Button onClick={handleCreate} loading={pending} className="mt-4 w-full">
            {pending ? "Criando..." : "Criar prato"}
          </Button>
        )}

        {!isCreate && (
          <Button onClick={onClose} className="mt-4 w-full">
            Concluído
          </Button>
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

      <ConfirmDialog
        request={
          confirmingRemove && current
            ? { message: `Remover "${current.name}" do cardápio?`, confirmLabel: "Remover", danger: true, onConfirm: remove }
            : null
        }
        onClose={() => setConfirmingRemove(false)}
      />
    </div>
  );
}
