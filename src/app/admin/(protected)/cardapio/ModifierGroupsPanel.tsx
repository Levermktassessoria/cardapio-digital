"use client";

import { useEffect, useState } from "react";
import {
  listModifierGroups,
  listModifierGroupsForItem,
  listCategoriesWithItems,
  createModifierGroup,
  updateModifierGroup,
  deleteModifierGroup,
  createModifierOption,
  updateModifierOption,
  deleteModifierOption,
  setItemModifierGroup,
  setCategoryModifierGroup,
} from "@/lib/actions/modifiers";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ConfirmDialog";

type OptionRow = {
  id: string;
  name: string;
  priceCents: number;
  isAvailable: boolean;
  colorHex?: string | null;
  imageUrl?: string | null;
  tierCount?: number | null;
};
type GroupRow = {
  id: string;
  name: string;
  isRequired: boolean;
  allowMultiple: boolean;
  pricingMode: "ADDITIVE" | "ABSOLUTE";
  cakeDimension?: string | null;
  options: OptionRow[];
  attached?: boolean;
  attachedItemIds?: string[];
  _count?: { menuItems: number };
};
type CategoryRow = { id: string; name: string; items: { id: string; name: string }[] };

const CAKE_DIMENSIONS = [
  { value: "", label: "Nenhuma" },
  { value: "MASSA", label: "Massa" },
  { value: "RECHEIO", label: "Recheio" },
  { value: "ANDARES", label: "Andares" },
  { value: "TAMANHO", label: "Tamanho" },
  { value: "SABOR", label: "Sabor" },
];

function OptionEditor({
  option,
  pricingMode,
  cakeDimension,
  onChanged,
}: {
  option: OptionRow;
  pricingMode: "ADDITIVE" | "ABSOLUTE";
  // Dimensão do GRUPO pai (ver GroupEditor) — define quais campos visuais
  // extras aparecem nesta opção (cor sempre; andares também pede quantidade).
  cakeDimension?: string | null;
  onChanged: () => void;
}) {
  const [name, setName] = useState(option.name);
  const [priceEuros, setPriceEuros] = useState((option.priceCents / 100).toFixed(2));
  const [available, setAvailable] = useState(option.isAvailable);
  const [colorHex, setColorHex] = useState(option.colorHex ?? "#e5e5e5");
  const [imageUrl, setImageUrl] = useState(option.imageUrl ?? null);
  const [tierCount, setTierCount] = useState(String(option.tierCount ?? 1));
  const [uploadPending, setUploadPending] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmingRemove, setConfirmingRemove] = useState(false);

  async function save(nextAvailable = available) {
    setSaving(true);
    try {
      await updateModifierOption(option.id, {
        name,
        priceEuros,
        isAvailable: nextAvailable,
        colorHex: cakeDimension ? colorHex : null,
        imageUrl: cakeDimension ? imageUrl : null,
        tierCount: cakeDimension === "ANDARES" ? parseInt(tierCount, 10) || 1 : null,
      });
      onChanged();
    } finally {
      setSaving(false);
    }
  }

  async function uploadImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadPending(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: formData });
      const data = await res.json();
      if (res.ok) setImageUrl(data.url);
    } finally {
      setUploadPending(false);
      e.target.value = "";
    }
  }

  async function toggleAvailable() {
    const next = !available;
    setAvailable(next);
    await save(next);
  }

  async function remove() {
    await deleteModifierOption(option.id);
    onChanged();
  }

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border px-2 py-1.5">
      <Input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Nome do modificador"
        className="min-w-[120px] flex-1"
      />
      <input
        value={priceEuros}
        onChange={(e) => setPriceEuros(e.target.value)}
        placeholder="0.00"
        title={pricingMode === "ABSOLUTE" ? "Preço final desta opção" : "Quanto soma ao preço do prato"}
        className="w-20 rounded border border-border-input bg-surface px-2 py-1 text-sm text-text"
      />
      {cakeDimension && (
        <>
          <input
            type="color"
            value={colorHex}
            onChange={(e) => setColorHex(e.target.value)}
            title="Cor no desenho do bolo"
            className="h-8 w-8 rounded border border-border-input"
          />
          <label className="cursor-pointer rounded border border-border px-2 py-1 text-xs text-text-muted">
            {uploadPending ? "Enviando..." : imageUrl ? "Textura ✓" : "+ Textura"}
            <input type="file" accept="image/*" onChange={uploadImage} className="hidden" disabled={uploadPending} />
          </label>
          {cakeDimension === "ANDARES" && (
            <input
              type="number"
              min={1}
              max={5}
              value={tierCount}
              onChange={(e) => setTierCount(e.target.value)}
              title="Quantos andares esta opção representa"
              className="w-14 rounded border border-border-input bg-surface px-2 py-1 text-sm text-text"
            />
          )}
        </>
      )}
      <Button size="sm" onClick={() => save()} loading={saving}>
        {saving ? "Salvando..." : "Salvar"}
      </Button>
      <button
        onClick={toggleAvailable}
        className={`rounded-full border px-2 py-0.5 text-xs font-medium ${
          available
            ? "border-green-300 text-green-700 dark:border-green-700 dark:text-green-300"
            : "border-border text-text-muted"
        }`}
      >
        {available ? "Disponível" : "Indisponível"}
      </button>
      <button onClick={() => setConfirmingRemove(true)} className="text-xs text-danger">
        Remover
      </button>

      <ConfirmDialog
        request={
          confirmingRemove
            ? { message: `Remover a opção "${name}"?`, confirmLabel: "Remover", danger: true, onConfirm: remove }
            : null
        }
        onClose={() => setConfirmingRemove(false)}
      />
    </div>
  );
}

function CategoryLinkRow({
  category,
  groupId,
  attachedItemIds,
  onChanged,
}: {
  category: CategoryRow;
  groupId: string;
  attachedItemIds: string[];
  onChanged: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const attachedSet = new Set(attachedItemIds);
  const attachedCount = category.items.filter((i) => attachedSet.has(i.id)).length;
  const allAttached = category.items.length > 0 && attachedCount === category.items.length;

  async function toggleCategory() {
    await setCategoryModifierGroup(category.id, groupId, !allAttached);
    onChanged();
  }

  async function toggleItem(itemId: string) {
    await setItemModifierGroup(itemId, groupId, !attachedSet.has(itemId));
    onChanged();
  }

  return (
    <div className="rounded-lg border border-border">
      <div className="flex items-center justify-between gap-2 px-2.5 py-2">
        <button
          onClick={() => setExpanded((v) => !v)}
          className="flex flex-1 items-center gap-2 text-left text-sm text-text"
        >
          <span className="text-text-muted">{expanded ? "▾" : "▸"}</span>
          {category.name}
          <span className="text-xs text-text-muted">
            ({attachedCount}/{category.items.length})
          </span>
        </button>
        {category.items.length > 0 && (
          <button
            onClick={toggleCategory}
            className={`shrink-0 rounded-full border px-2 py-0.5 text-xs font-medium ${
              allAttached ? "border-danger/40 text-danger" : "border-border text-text"
            }`}
          >
            {allAttached ? "Desvincular todos" : "Vincular categoria inteira"}
          </button>
        )}
      </div>
      {expanded && (
        <div className="space-y-1 border-t border-border p-2">
          {category.items.map((item) => (
            <label key={item.id} className="flex items-center gap-2 rounded px-1.5 py-1 text-sm text-text hover:bg-bg">
              <input
                type="checkbox"
                checked={attachedSet.has(item.id)}
                onChange={() => toggleItem(item.id)}
              />
              {item.name}
            </label>
          ))}
          {category.items.length === 0 && (
            <p className="px-1.5 py-1 text-xs text-text-muted">Sem pratos nesta categoria.</p>
          )}
        </div>
      )}
    </div>
  );
}

function GroupEditor({
  group,
  menuItemId,
  categories,
  cakeBuilderEnabled,
  onChanged,
}: {
  group: GroupRow;
  menuItemId: string | null;
  categories: CategoryRow[] | null;
  // Só true vindo de ProductEditDrawer/CardapioClient quando
  // Restaurant.cakeBuilderEnabled — esconde o seletor de dimensão pra
  // qualquer restaurante que não usa Bolos personalizados.
  cakeBuilderEnabled?: boolean;
  onChanged: () => void;
}) {
  const [name, setName] = useState(group.name);
  const [isRequired, setIsRequired] = useState(group.isRequired);
  const [allowMultiple, setAllowMultiple] = useState(group.allowMultiple);
  const [pricingMode, setPricingMode] = useState<"ADDITIVE" | "ABSOLUTE">(group.pricingMode);
  const [cakeDimension, setCakeDimension] = useState(group.cakeDimension ?? "");
  const [newOptionName, setNewOptionName] = useState("");
  const [newOptionPrice, setNewOptionPrice] = useState("0.00");
  const [savingName, setSavingName] = useState(false);

  async function save(next: {
    name?: string;
    isRequired?: boolean;
    allowMultiple?: boolean;
    pricingMode?: "ADDITIVE" | "ABSOLUTE";
    cakeDimension?: string;
  }) {
    const merged = {
      name: next.name ?? name,
      isRequired: next.isRequired ?? isRequired,
      allowMultiple: next.allowMultiple ?? allowMultiple,
      pricingMode: next.pricingMode ?? pricingMode,
      cakeDimension: (next.cakeDimension ?? cakeDimension) || null,
    };
    await updateModifierGroup(group.id, merged);
    onChanged();
  }

  async function saveName() {
    setSavingName(true);
    try {
      await save({ name });
    } finally {
      setSavingName(false);
    }
  }

  async function addOption(e: React.FormEvent) {
    e.preventDefault();
    if (!newOptionName.trim()) return;
    await createModifierOption(group.id, newOptionName, newOptionPrice);
    setNewOptionName("");
    setNewOptionPrice("0.00");
    onChanged();
  }

  async function toggleAttach() {
    if (!menuItemId) return;
    await setItemModifierGroup(menuItemId, group.id, !group.attached);
    onChanged();
  }

  return (
    <div className="space-y-3 border-t border-border bg-bg p-3">
      <div className="flex items-center gap-2">
        <Input value={name} onChange={(e) => setName(e.target.value)} className="flex-1 font-medium" />
        <Button size="sm" onClick={saveName} loading={savingName} className="shrink-0">
          {savingName ? "Salvando..." : "Salvar"}
        </Button>
      </div>

      {menuItemId && (
        <Button
          onClick={toggleAttach}
          variant={group.attached ? "danger" : "primary"}
          className="w-full"
        >
          {group.attached ? "Desassociar deste prato" : "Associar a este prato"}
        </Button>
      )}

      {!menuItemId && categories && (
        <div>
          <p className="mb-1.5 text-xs font-medium text-text-muted">
            Vincular a (categoria inteira ou prato por prato)
          </p>
          <div className="space-y-1.5">
            {categories.map((category) => (
              <CategoryLinkRow
                key={category.id}
                category={category}
                groupId={group.id}
                attachedItemIds={group.attachedItemIds ?? []}
                onChanged={onChanged}
              />
            ))}
            {categories.length === 0 && (
              <p className="text-xs text-text-muted">Crie uma categoria no Cardápio primeiro.</p>
            )}
          </div>
        </div>
      )}

      <div>
        <p className="mb-1 text-xs font-medium text-text-muted">Selecionar condição</p>
        <div className="flex gap-4 text-sm text-text">
          <label className="flex items-center gap-1.5">
            <input
              type="radio"
              checked={!isRequired}
              onChange={() => {
                setIsRequired(false);
                save({ isRequired: false });
              }}
            />
            Opcional
          </label>
          <label className="flex items-center gap-1.5">
            <input
              type="radio"
              checked={isRequired}
              onChange={() => {
                setIsRequired(true);
                save({ isRequired: true });
              }}
            />
            Obrigatório
          </label>
        </div>
      </div>

      <div>
        <p className="mb-1 text-xs font-medium text-text-muted">Nessa categoria, o cliente pode escolher</p>
        <div className="flex gap-4 text-sm text-text">
          <label className="flex items-center gap-1.5">
            <input
              type="radio"
              checked={!allowMultiple}
              onChange={() => {
                setAllowMultiple(false);
                save({ allowMultiple: false });
              }}
            />
            Apenas uma opção
          </label>
          <label className="flex items-center gap-1.5">
            <input
              type="radio"
              checked={allowMultiple}
              onChange={() => {
                setAllowMultiple(true);
                save({ allowMultiple: true });
              }}
            />
            Várias
          </label>
        </div>
      </div>

      <div>
        <p className="mb-1 text-xs font-medium text-text-muted">Como o preço das opções funciona</p>
        <div className="space-y-1.5 text-sm text-text">
          <label className="flex items-start gap-1.5">
            <input
              type="radio"
              className="mt-0.5"
              checked={pricingMode === "ADDITIVE"}
              onChange={() => {
                setPricingMode("ADDITIVE");
                save({ pricingMode: "ADDITIVE" });
              }}
            />
            <span>
              Soma ao preço do prato
              <span className="block text-xs text-text-muted">
                Pra extras/upsell (ex.: &quot;+ bacon&quot;, &quot;+ borda recheada&quot;). Preço 0 = não cobra nada a mais.
              </span>
            </span>
          </label>
          <label className="flex items-start gap-1.5">
            <input
              type="radio"
              className="mt-0.5"
              checked={pricingMode === "ABSOLUTE"}
              onChange={() => {
                setPricingMode("ABSOLUTE");
                save({ pricingMode: "ABSOLUTE" });
              }}
            />
            <span>
              Substitui o preço do prato
              <span className="block text-xs text-text-muted">
                Pra tamanho/variante (ex.: Pequeno 7€, Grande 9€) — cada opção já é o preço final,
                não soma com o preço cadastrado no prato.
              </span>
            </span>
          </label>
        </div>
      </div>

      {cakeBuilderEnabled && (
        <div>
          <p className="mb-1 text-xs font-medium text-text-muted">
            Dimensão do bolo (Bolos personalizados)
          </p>
          <select
            value={cakeDimension}
            onChange={(e) => {
              setCakeDimension(e.target.value);
              save({ cakeDimension: e.target.value });
            }}
            className="w-full rounded-lg border border-border-input bg-surface px-3 py-2 text-sm text-text"
          >
            {CAKE_DIMENSIONS.map((d) => (
              <option key={d.value} value={d.value}>
                {d.label}
              </option>
            ))}
          </select>
          {cakeDimension === "TAMANHO" && (
            <p className="mt-1 text-xs text-text-muted">
              A ordem das opções abaixo também define a escala do desenho, da menor pra maior.
            </p>
          )}
          {cakeDimension === "ANDARES" && (
            <p className="mt-1 text-xs text-text-muted">
              Preencha &quot;andares&quot; em cada opção abaixo (ex.: 1, 2, 3).
            </p>
          )}
        </div>
      )}

      <div className="space-y-1.5">
        <p className="text-xs font-medium text-text-muted">Opções ({group.options.length})</p>
        {group.options.map((option) => (
          <OptionEditor
            key={option.id}
            option={option}
            pricingMode={pricingMode}
            cakeDimension={cakeDimension || null}
            onChanged={onChanged}
          />
        ))}
        {group.options.length === 0 && (
          <p className="text-xs text-text-muted">Nenhuma opção ainda — adicione abaixo.</p>
        )}
      </div>

      <form onSubmit={addOption} className="flex flex-wrap items-center gap-2">
        <Input
          value={newOptionName}
          onChange={(e) => setNewOptionName(e.target.value)}
          placeholder="Nome (ex: Coca-cola, Grande)"
          className="min-w-[140px] flex-1"
        />
        <input
          value={newOptionPrice}
          onChange={(e) => setNewOptionPrice(e.target.value)}
          placeholder="0.00"
          className="w-20 rounded-lg border border-border-input bg-surface px-3 py-1.5 text-sm text-text"
        />
        <Button size="sm" type="submit">
          + Adicionar
        </Button>
      </form>
      <p className="text-xs text-text-muted">
        {pricingMode === "ADDITIVE"
          ? "Preço 0 = não cobra nada a mais (ex.: escolher o sabor)."
          : "Preço = valor final do prato com essa opção escolhida (não soma com o preço do prato)."}
      </p>
    </div>
  );
}

export function ModifierGroupsPanel({
  menuItemId,
  cakeBuilderEnabled = false,
  onClose,
}: {
  menuItemId: string | null;
  cakeBuilderEnabled?: boolean;
  onClose: () => void;
}) {
  const [groups, setGroups] = useState<GroupRow[] | null>(null);
  const [categories, setCategories] = useState<CategoryRow[] | null>(null);
  const [query, setQuery] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [newGroupName, setNewGroupName] = useState("");
  const [confirmingRemoveGroupId, setConfirmingRemoveGroupId] = useState<string | null>(null);

  async function load() {
    const data = menuItemId ? await listModifierGroupsForItem(menuItemId) : await listModifierGroups();
    setGroups(data as GroupRow[]);
  }

  useEffect(() => {
    load();
    if (!menuItemId) listCategoriesWithItems().then(setCategories);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [menuItemId]);

  async function createGroup(e: React.FormEvent) {
    e.preventDefault();
    if (!newGroupName.trim()) return;
    const id = await createModifierGroup(newGroupName);
    setNewGroupName("");
    await load();
    setExpandedId(id);
  }

  async function removeGroup(groupId: string) {
    await deleteModifierGroup(groupId);
    await load();
  }

  const filtered = (groups ?? []).filter((g) => g.name.toLowerCase().includes(query.toLowerCase()));

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-4"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col rounded-2xl bg-surface">
        <div className="flex items-center justify-between border-b border-border p-4">
          <h2 className="text-lg font-semibold text-text">Editar modificadores</h2>
          <button onClick={onClose} className="text-text-muted">
            ✕
          </button>
        </div>
        <div className="flex items-center gap-2 border-b border-border p-4">
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Pesquisa de categoria" className="flex-1" />
        </div>
        <form onSubmit={createGroup} className="flex items-center gap-2 border-b border-border p-4">
          <Input
            value={newGroupName}
            onChange={(e) => setNewGroupName(e.target.value)}
            placeholder="Nome do novo grupo (ex: Tamanho, Acompanhamento)"
            className="flex-1"
          />
          <Button type="submit" className="shrink-0">
            + Criar categoria
          </Button>
        </form>
        <div className="flex-1 overflow-y-auto p-4">
          {groups === null && <p className="text-sm text-text-muted">Carregando...</p>}
          {groups !== null && filtered.length === 0 && (
            <p className="text-sm text-text-muted">Nenhum grupo de modificador ainda.</p>
          )}
          <div className="space-y-2">
            {filtered.map((group) => (
              <div key={group.id} className="rounded-xl border border-border">
                <button
                  onClick={() => setExpandedId(expandedId === group.id ? null : group.id)}
                  className="flex w-full items-center justify-between px-3 py-2.5 text-left"
                >
                  <span className="flex items-center gap-2 text-sm font-medium text-text">
                    {group.name}
                    {group.attached && (
                      <span className="rounded-full bg-success/15 px-2 py-0.5 text-[11px] text-success">
                        Associado
                      </span>
                    )}
                    {!menuItemId && group._count && (
                      <span className="rounded-full bg-bg px-2 py-0.5 text-[11px] text-text-muted">
                        {group._count.menuItems} prato(s)
                      </span>
                    )}
                  </span>
                  <span className="flex items-center gap-2">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setConfirmingRemoveGroupId(group.id);
                      }}
                      className="text-xs text-danger"
                    >
                      Excluir
                    </button>
                    <span className="text-text-muted">{expandedId === group.id ? "▴" : "▾"}</span>
                  </span>
                </button>
                {expandedId === group.id && (
                  <GroupEditor
                    group={group}
                    menuItemId={menuItemId}
                    categories={categories}
                    cakeBuilderEnabled={cakeBuilderEnabled}
                    onChanged={load}
                  />
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      <ConfirmDialog
        request={
          confirmingRemoveGroupId
            ? {
                message: `Remover o grupo de modificador "${filtered.find((g) => g.id === confirmingRemoveGroupId)?.name}"? Ele sai de todos os pratos ligados.`,
                confirmLabel: "Remover",
                danger: true,
                onConfirm: () => removeGroup(confirmingRemoveGroupId),
              }
            : null
        }
        onClose={() => setConfirmingRemoveGroupId(null)}
      />
    </div>
  );
}
