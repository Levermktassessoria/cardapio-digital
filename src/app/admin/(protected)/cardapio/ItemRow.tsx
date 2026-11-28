"use client";

import { useRef, useState } from "react";
import type { MenuItem } from "@prisma/client";
import { formatCents } from "@/lib/money";
import { deleteMenuItem, setItemImage, toggleItemAvailability, toggleItemFeatured } from "@/lib/actions/menu";

export function ItemRow({ item }: { item: MenuItem }) {
  const [pending, setPending] = useState(false);
  const [imageUrl, setImageUrl] = useState(item.imageUrl);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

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
