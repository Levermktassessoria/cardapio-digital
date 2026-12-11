"use client";

import { useState, useTransition } from "react";
import { setRestaurantLimits } from "@/lib/actions/super-admin";

export function RestaurantLimitsForm({
  restaurantId,
  restaurantName,
  pdfImportLimitPerMonth,
  translationGenerateLimitPerMonth,
}: {
  restaurantId: string;
  restaurantName: string;
  pdfImportLimitPerMonth: number;
  translationGenerateLimitPerMonth: number;
}) {
  const [open, setOpen] = useState(false);
  const [pdfLimit, setPdfLimit] = useState(String(pdfImportLimitPerMonth));
  const [langLimit, setLangLimit] = useState(String(translationGenerateLimitPerMonth));
  const [pending, startTransition] = useTransition();
  const [saved, setSaved] = useState(false);

  function save() {
    setSaved(false);
    startTransition(async () => {
      await setRestaurantLimits(restaurantId, {
        pdfImportLimitPerMonth: parseInt(pdfLimit, 10) || 0,
        translationGenerateLimitPerMonth: parseInt(langLimit, 10) || 0,
      });
      setSaved(true);
    });
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="rounded-lg border px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
      >
        Limites de IA
      </button>

      {open && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setOpen(false)}
        >
          <div className="w-full max-w-sm rounded-2xl bg-white p-6" onClick={(e) => e.stopPropagation()}>
            <p className="text-sm font-semibold text-neutral-900">Limites de IA — {restaurantName}</p>
            <p className="mt-1 text-xs text-neutral-500">
              Protege o custo da chave de IA compartilhada — sobrescreve só este restaurante.
            </p>

            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs text-neutral-600">Importações de PDF por mês</label>
                <input
                  type="number"
                  min={0}
                  value={pdfLimit}
                  onChange={(e) => setPdfLimit(e.target.value)}
                  className="w-full rounded-lg border px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-neutral-600">Atualizações de idioma por mês</label>
                <input
                  type="number"
                  min={0}
                  value={langLimit}
                  onChange={(e) => setLangLimit(e.target.value)}
                  className="w-full rounded-lg border px-3 py-2 text-sm"
                />
              </div>
            </div>

            {saved && <p className="mt-2 text-xs text-green-700">Salvo!</p>}

            <div className="mt-5 flex gap-2">
              <button
                onClick={() => setOpen(false)}
                className="flex-1 rounded-lg border px-4 py-2 text-sm font-medium text-neutral-700"
              >
                Fechar
              </button>
              <button
                onClick={save}
                disabled={pending}
                className="flex-1 rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
              >
                {pending ? "Salvando..." : "Salvar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
