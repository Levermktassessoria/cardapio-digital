"use client";

import { useState } from "react";
import type { Restaurant } from "@prisma/client";
import { updateSettings } from "@/lib/actions/settings";

export function SettingsForm({ restaurant }: { restaurant: Restaurant }) {
  const [name, setName] = useState(restaurant.name);
  const [brandColor, setBrandColor] = useState(restaurant.brandColor);
  const [metaPixelId, setMetaPixelId] = useState(restaurant.metaPixelId ?? "");
  const [gaMeasurementId, setGaMeasurementId] = useState(restaurant.gaMeasurementId ?? "");
  const [googleReviewUrl, setGoogleReviewUrl] = useState(restaurant.googleReviewUrl ?? "");
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setSaved(false);
    await updateSettings({ name, brandColor, metaPixelId, gaMeasurementId, googleReviewUrl });
    setPending(false);
    setSaved(true);
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-xl border bg-white p-4">
      <div>
        <label className="mb-1 block text-sm text-neutral-600">Nome do restaurante</label>
        <input value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm" />
      </div>
      <div>
        <label className="mb-1 block text-sm text-neutral-600">Cor da marca</label>
        <input type="color" value={brandColor} onChange={(e) => setBrandColor(e.target.value)} className="h-10 w-20 rounded-lg border" />
      </div>
      <div>
        <label className="mb-1 block text-sm text-neutral-600">Meta Pixel ID (Facebook/Instagram Ads)</label>
        <input
          value={metaPixelId}
          onChange={(e) => setMetaPixelId(e.target.value)}
          placeholder="Ex: 1234567890"
          className="w-full rounded-lg border px-3 py-2 text-sm"
        />
      </div>
      <div>
        <label className="mb-1 block text-sm text-neutral-600">Google Analytics (GA4) — Measurement ID</label>
        <input
          value={gaMeasurementId}
          onChange={(e) => setGaMeasurementId(e.target.value)}
          placeholder="Ex: G-XXXXXXX"
          className="w-full rounded-lg border px-3 py-2 text-sm"
        />
      </div>
      <div>
        <label className="mb-1 block text-sm text-neutral-600">Link de avaliação do Google</label>
        <input
          value={googleReviewUrl}
          onChange={(e) => setGoogleReviewUrl(e.target.value)}
          placeholder="https://g.page/r/..."
          className="w-full rounded-lg border px-3 py-2 text-sm"
        />
      </div>
      <button disabled={pending} className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60">
        {pending ? "Guardando..." : "Guardar"}
      </button>
      {saved && <span className="ml-2 text-sm text-green-700">Guardado!</span>}
    </form>
  );
}
