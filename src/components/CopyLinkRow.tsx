"use client";

import { useState } from "react";

// Linha "label: link" com botão de copiar — usada nas configurações do
// restaurante pra links públicos que o dono vai querer colar em outro
// lugar (bio, anúncio, WhatsApp), sem precisar selecionar o texto manualmente.
export function CopyLinkRow({ label, url }: { label: string; url: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard indisponível — o link já fica visível na linha pra copiar manualmente
    }
  }

  return (
    <p className="flex flex-wrap items-center gap-2">
      <span>{label}:</span>
      <a href={url} target="_blank" rel="noreferrer" className="text-blue-600">
        {url}
      </a>
      <button
        type="button"
        onClick={copy}
        className="shrink-0 rounded-lg border px-2 py-0.5 text-xs font-medium text-neutral-700 hover:bg-neutral-100"
      >
        {copied ? "Copiado!" : "Copiar"}
      </button>
    </p>
  );
}
