"use client";

import { useRef, useState } from "react";
import type { MenuItem } from "@prisma/client";
import { formatCents } from "@/lib/money";
import {
  deleteMenuItem,
  setItemEnvironment,
  setItemImage,
  setItemPrepTime,
  setItemTags,
  toggleItemAvailability,
  toggleItemFeatured,
} from "@/lib/actions/menu";

export function ItemRow({
  item,
  environments,
}: {
  item: MenuItem;
  environments: { id: string; name: string }[];
}) {
  const [pending, setPending] = useState(false);
  const [imageUrl, setImageUrl] = useState(item.imageUrl);
  const [tags, setTags] = useState(item.dietaryTags ?? "");
  const [prepTime, setPrepTime] = useState(String(item.prepTimeMinutes));
  const [environmentId, setEnvironmentId] = useState(item.environmentId);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function saveTags() {
    await setItemTags(item.id, tags);
  }

  async function savePrepTime() {
    await setItemPrepTime(item.id, prepTime);
  }

  async function changeEnvironment(value: string) {
    setEnvironmentId(value);
    await setItemEnvironment(item.id, value);
  }

  async function toggle() {
    setPending(true);
    await toggleItemAvailability(item.id, !item.isAvailable);
    setPending(false);
  }

  async function toggleFeatured() {
    setPending(true);
    await toggleItemFeatured(item.id, !item.isFeatured);
    setPending(false);
  }

  async function remove() {
    if (!confirm(`Remover "${item.name}" do cardápio?`)) return;
    setPending(true);
    await deleteMenuItem(item.id);
    setPending(false);
  }

  async function onFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setPending(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Falha no upload");
      await setItemImage(item.id, data.url);
      setImageUrl(data.url);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Falha no upload");
    } finally {
      setPending(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  return (
    <div className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2">
      <button
        onClick={() => fileInputRef.current?.click()}
        className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-neutral-100"
        title="Trocar foto"
      >
        {imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imageUrl} alt={item.name} className="h-full w-full object-cover" />
        ) : (
          <span className="flex h-full w-full items-center justify-center text-lg text-neutral-300">📷</span>
        )}
      </button>
      <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={onFileSelected} />

      <div className="min-w-0 flex-1">
        <p className={`text-sm font-medium ${!item.isAvailable ? "text-neutral-400" : ""}`}>
          {item.name}
        </p>
        <p className="text-xs text-neutral-500">{formatCents(item.priceCents)}</p>
        <div className="mt-1 flex items-center gap-1">
          <input
            type="number"
            min={0}
            value={prepTime}
            onChange={(e) => setPrepTime(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && savePrepTime()}
            className="w-14 rounded border px-1.5 py-0.5 text-xs text-neutral-500"
          />
          <span className="text-xs text-neutral-400">min. preparo (0=bebida)</span>
          <button onClick={savePrepTime} className="shrink-0 rounded border px-1.5 text-xs text-neutral-500">
            Salvar
          </button>
          <select
            value={environmentId}
            onChange={(e) => changeEnvironment(e.target.value)}
            className="rounded border px-1 py-0.5 text-xs text-neutral-500"
          >
            {environments.map((env) => (
              <option key={env.id} value={env.id}>
                {env.name}
              </option>
            ))}
          </select>
        </div>
        <div className="mt-1 flex gap-1">
          <input
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && saveTags()}
            placeholder="tags: vegetariano, sem lactose..."
            className="w-full rounded border px-1.5 py-0.5 text-xs text-neutral-500"
          />
          <button
            onClick={saveTags}
            className="shrink-0 rounded border px-1.5 text-xs text-neutral-500"
          >
            Salvar
          </button>
        </div>
        {uploadError && <p className="text-xs text-red-600">{uploadError}</p>}
      </div>
      <button
        onClick={toggleFeatured}
        disabled={pending}
        className={`rounded-lg border px-2 py-1 text-xs disabled:opacity-50 ${
          item.isFeatured ? "border-amber-500 text-amber-700" : "text-neutral-600"
        }`}
      >
        {item.isFeatured ? "★ Destaque" : "Destacar"}
      </button>
      <button
        onClick={toggle}
        disabled={pending}
        className="rounded-lg border px-2 py-1 text-xs text-neutral-600 disabled:opacity-50"
      >
        {item.isAvailable ? "Disponível" : "Esgotado"}
      </button>
      <button
        onClick={remove}
        disabled={pending}
        className="rounded-lg border px-2 py-1 text-xs text-red-600 disabled:opacity-50"
      >
        Remover
      </button>
    </div>
  );
}
