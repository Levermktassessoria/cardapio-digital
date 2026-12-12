"use client";

import { useState, useTransition } from "react";
import { setRestaurantLimits } from "@/lib/actions/super-admin";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";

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
        className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-text hover:bg-bg"
      >
        Limites de IA
      </button>

      {open && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setOpen(false)}
        >
          <div className="w-full max-w-sm rounded-2xl bg-surface p-6" onClick={(e) => e.stopPropagation()}>
            <p className="text-sm font-semibold text-text">Limites de IA — {restaurantName}</p>
            <p className="mt-1 text-xs text-text-muted">
              Protege o custo da chave de IA compartilhada — sobrescreve só este restaurante.
            </p>

            <div className="mt-4 space-y-3">
              <Input
                label="Importações de PDF por mês"
                type="number"
                min={0}
                value={pdfLimit}
                onChange={(e) => setPdfLimit(e.target.value)}
              />
              <Input
                label="Atualizações de idioma por mês"
                type="number"
                min={0}
                value={langLimit}
                onChange={(e) => setLangLimit(e.target.value)}
              />
            </div>

            {saved && <p className="mt-2 text-xs text-success">Salvo!</p>}

            <div className="mt-5 flex gap-2">
              <Button variant="ghost" onClick={() => setOpen(false)} className="flex-1">
                Fechar
              </Button>
              <Button onClick={save} loading={pending} className="flex-1">
                {pending ? "Salvando..." : "Salvar"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
