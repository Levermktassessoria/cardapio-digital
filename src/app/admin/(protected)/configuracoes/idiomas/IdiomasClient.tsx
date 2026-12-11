"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Lang } from "@/lib/i18n";
import { EXTRA_LANGUAGES } from "@/lib/i18n";
import { acquireLanguage, removeLanguage, refreshTranslations } from "@/lib/actions/languages";
import { TranslationReview } from "./TranslationReview";

export function IdiomasClient({
  enabledLanguages,
  apiConfigured,
  usage,
}: {
  enabledLanguages: Lang[];
  apiConfigured: boolean;
  usage: { used: number; limit: number };
}) {
  const router = useRouter();
  const [pendingLang, setPendingLang] = useState<Lang | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reviewingLang, setReviewingLang] = useState<Lang | null>(null);
  const [confirmingRemove, setConfirmingRemove] = useState<Lang | null>(null);

  async function handleAcquire(lang: Lang) {
    setPendingLang(lang);
    setError(null);
    const result = await acquireLanguage(lang);
    setPendingLang(null);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.refresh();
  }

  async function handleRefresh(lang: Lang) {
    setPendingLang(lang);
    setError(null);
    const result = await refreshTranslations(lang);
    setPendingLang(null);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.refresh();
  }

  async function handleRemove(lang: Lang) {
    setConfirmingRemove(null);
    setPendingLang(lang);
    await removeLanguage(lang);
    setPendingLang(null);
    router.refresh();
  }

  return (
    <div className="max-w-2xl space-y-4">
      <div>
        <h1 className="text-lg font-semibold text-neutral-900">Idiomas do cardápio</h1>
        <p className="text-sm text-neutral-500">
          O português é sempre o idioma base. Adquira os idiomas que quiser oferecer ao cliente — a tradução é feita
          automaticamente por IA, uma única vez (não gera custo por cliente que acessa). Você pode desativar um
          idioma a qualquer momento sem perder as traduções já feitas.
        </p>
      </div>

      <p className="text-xs text-neutral-400">
        {usage.used}/{usage.limit} atualizações de idioma usadas este mês (adquirir ou atualizar traduções).
      </p>

      {!apiConfigured && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          A tradução automática ainda não está configurada neste ambiente (falta a chave de API no servidor) — fale
          com a agência antes de tentar adquirir um idioma.
        </p>
      )}
      {error && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      <div className="space-y-3">
        {EXTRA_LANGUAGES.map((lang) => {
          const isEnabled = enabledLanguages.includes(lang.code);
          const isPending = pendingLang === lang.code;
          return (
            <div key={lang.code} className="rounded-xl border bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-2xl">{lang.flag}</span>
                  <div>
                    <p className="font-medium text-neutral-900">{lang.label}</p>
                    {isEnabled && <p className="text-xs text-green-700">Ativo no cardápio</p>}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {isEnabled ? (
                    <>
                      <button
                        onClick={() => setReviewingLang(reviewingLang === lang.code ? null : lang.code)}
                        className="rounded-lg border px-3 py-1.5 text-sm font-medium text-neutral-700"
                      >
                        {reviewingLang === lang.code ? "Fechar revisão" : "Revisar traduções"}
                      </button>
                      <button
                        onClick={() => handleRefresh(lang.code)}
                        disabled={isPending}
                        className="rounded-lg border px-3 py-1.5 text-sm font-medium text-neutral-700 disabled:opacity-60"
                      >
                        {isPending ? "Atualizando..." : "Atualizar traduções"}
                      </button>
                      <button
                        onClick={() => setConfirmingRemove(lang.code)}
                        disabled={isPending}
                        className="rounded-lg border border-red-200 px-3 py-1.5 text-sm font-medium text-red-600 disabled:opacity-60"
                      >
                        Remover
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => handleAcquire(lang.code)}
                      disabled={isPending || !apiConfigured}
                      className="rounded-lg bg-neutral-900 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-60"
                    >
                      {isPending ? "Traduzindo..." : "Adquirir"}
                    </button>
                  )}
                </div>
              </div>

              {reviewingLang === lang.code && (
                <div className="mt-4 border-t pt-4">
                  <TranslationReview language={lang.code} />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {confirmingRemove && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setConfirmingRemove(null)}
        >
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 text-center" onClick={(e) => e.stopPropagation()}>
            <p className="text-sm text-neutral-900">
              Remover o idioma{" "}
              <strong>{EXTRA_LANGUAGES.find((l) => l.code === confirmingRemove)?.label}</strong> do cardápio?
            </p>
            <p className="mt-2 text-xs text-neutral-500">
              O cliente deixa de poder escolher esse idioma. As traduções ficam guardadas, dá pra reativar depois sem
              traduzir tudo de novo.
            </p>
            <div className="mt-5 flex gap-2">
              <button
                onClick={() => setConfirmingRemove(null)}
                className="flex-1 rounded-lg border px-4 py-2 text-sm font-medium text-neutral-700"
              >
                Cancelar
              </button>
              <button
                onClick={() => handleRemove(confirmingRemove)}
                className="flex-1 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white"
              >
                Remover
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
