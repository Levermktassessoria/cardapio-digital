"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { updateCakeBuilderEnabled } from "@/lib/actions/cake-builder";
import { ConfirmDialog, type ConfirmRequest } from "@/components/ConfirmDialog";

export function BolosSettingsClient({ initialEnabled }: { initialEnabled: boolean }) {
  const router = useRouter();
  const [enabled, setEnabled] = useState(initialEnabled);
  const [confirming, setConfirming] = useState<ConfirmRequest | null>(null);

  function askEnable() {
    setConfirming({
      title: "Ativar Bolos personalizados",
      message:
        "Só ative se o seu restaurante trabalhar com bolos personalizados/confeitaria — isso vai mostrar uma categoria de encomendas de bolo no cardápio de takeaway.",
      confirmLabel: "Ativar",
      onConfirm: async () => {
        setEnabled(true);
        await updateCakeBuilderEnabled(true);
        router.refresh();
      },
    });
  }

  async function disable() {
    setEnabled(false);
    await updateCakeBuilderEnabled(false);
    router.refresh();
  }

  return (
    <div className="max-w-lg space-y-4">
      <div className="rounded-xl border border-border bg-surface p-4">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => (e.target.checked ? askEnable() : disable())}
          />
          <span className="text-sm font-medium text-text">Ativar Bolos personalizados</span>
        </label>
        <p className="mt-1 text-xs text-text-muted">
          Desligar não apaga nada — só esconde a categoria de bolos personalizados inteira do cardápio
          de takeaway (produtos simples dela incluídos) e some com os campos de configuração aqui no admin.
        </p>
      </div>

      <ConfirmDialog request={confirming} onClose={() => setConfirming(null)} />
    </div>
  );
}
