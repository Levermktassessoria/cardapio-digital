"use client";

import { useState } from "react";
import type { Restaurant } from "@prisma/client";
import { updateSettings } from "@/lib/actions/settings";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";

export function SettingsForm({ restaurant }: { restaurant: Restaurant }) {
  const [name, setName] = useState(restaurant.name);
  const [brandColor, setBrandColor] = useState(restaurant.brandColor);
  const [timezone, setTimezone] = useState(restaurant.timezone);
  const [metaPixelId, setMetaPixelId] = useState(restaurant.metaPixelId ?? "");
  const [gaMeasurementId, setGaMeasurementId] = useState(restaurant.gaMeasurementId ?? "");
  const [googleReviewUrl, setGoogleReviewUrl] = useState(restaurant.googleReviewUrl ?? "");
  const [address, setAddress] = useState(restaurant.address ?? "");
  const [openingHoursText, setOpeningHoursText] = useState(restaurant.openingHoursText ?? "");
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setSaved(false);
    await updateSettings({
      name,
      brandColor,
      timezone,
      metaPixelId,
      gaMeasurementId,
      googleReviewUrl,
      address,
      openingHoursText,
    });
    setPending(false);
    setSaved(true);
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-xl border border-border bg-surface p-4">
      <Input label="Nome do restaurante" value={name} onChange={(e) => setName(e.target.value)} />
      <div>
        <label className="mb-1 block text-sm text-text-muted">Cor da marca</label>
        <input
          type="color"
          value={brandColor}
          onChange={(e) => setBrandColor(e.target.value)}
          className="h-10 w-20 rounded-lg border border-border-input"
        />
      </div>
      <div>
        <label className="mb-1 block text-sm text-text-muted">Fuso horário (pro cardápio inteligente por horário)</label>
        <select
          value={timezone}
          onChange={(e) => setTimezone(e.target.value)}
          className="w-full rounded-lg border border-border-input bg-surface px-3 py-2 text-sm text-text"
        >
          <option value="Europe/Lisbon">Lisboa (Portugal)</option>
          <option value="Atlantic/Azores">Açores</option>
          <option value="America/Sao_Paulo">São Paulo / Brasília</option>
          <option value="America/Manaus">Manaus</option>
          <option value="America/Fortaleza">Fortaleza / Recife</option>
          <option value="Europe/Madrid">Madrid</option>
        </select>
      </div>
      <Input
        label="Meta Pixel ID (Facebook/Instagram Ads)"
        value={metaPixelId}
        onChange={(e) => setMetaPixelId(e.target.value)}
        placeholder="Ex: 1234567890"
      />
      <Input
        label="Google Analytics (GA4) — Measurement ID"
        value={gaMeasurementId}
        onChange={(e) => setGaMeasurementId(e.target.value)}
        placeholder="Ex: G-XXXXXXX"
      />
      <Input
        label="Link de avaliação do Google"
        value={googleReviewUrl}
        onChange={(e) => setGoogleReviewUrl(e.target.value)}
        placeholder="https://g.page/r/..."
      />
      <Input
        label="Morada (usada pelo layout Clássico do cardápio)"
        value={address}
        onChange={(e) => setAddress(e.target.value)}
        placeholder="Ex: Rua das Flores, 123, Lisboa"
      />
      <Input
        label="Horário de funcionamento (usado pelo layout Clássico do cardápio)"
        value={openingHoursText}
        onChange={(e) => setOpeningHoursText(e.target.value)}
        placeholder="Ex: Seg a Sáb, 12h–23h"
      />
      <Button type="submit" loading={pending}>
        {pending ? "Guardando..." : "Guardar"}
      </Button>
      {saved && <span className="ml-2 text-sm text-success">Guardado!</span>}
    </form>
  );
}
