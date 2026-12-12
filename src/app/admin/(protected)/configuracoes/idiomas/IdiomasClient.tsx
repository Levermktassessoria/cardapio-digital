"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Lang } from "@/lib/i18n";
import { EXTRA_LANGUAGES } from "@/lib/i18n";
import { acquireLanguage, removeLanguage, refreshTranslations } from "@/lib/actions/languages";
import { TranslationReview } from "./TranslationReview";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ConfirmDialog";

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
        <h1 className="text-lg font-semibold text-text">Idiomas do cardápio</h1>
        <p className="text-sm text-text-muted">
          O português é sempre o idioma base. Adquira os idiomas que quiser oferecer ao cliente — a tradução é feita
          automaticamente por IA, uma única vez (não gera custo por cliente que acessa). Você pode desativar um
          idioma a qualquer momento sem perder as traduções já feitas.
        </p>
      </div>

      <p className="text-xs text-text-muted">
        {usage.used}/{usage.limit} atualizações de idioma usadas este mês (adquirir ou atualizar traduções).
      </p>

      {!apiConfigured && (
        <p className="rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-sm text-warning">
          A tradução automática ainda não está configurada neste ambiente (falta a chave de API no servidor) — fale
          com a agência antes de tentar adquirir um idioma.
        </p>
      )}
      {error && <p className="rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}

      <div className="space-y-3">
        {EXTRA_LANGUAGES.map((lang) => {
          const isEnabled = enabledLanguages.includes(lang.code);
          const isPending = pendingLang === lang.code;
          return (
            <Card key={lang.code}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-2xl">{lang.flag}</span>
                  <div>
                    <p className="font-medium text-text">{lang.label}</p>
                    {isEnabled && <p className="text-xs text-success">Ativo no cardápio</p>}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {isEnabled ? (
                    <>
                      <button
                        onClick={() => setReviewingLang(reviewingLang === lang.code ? null : lang.code)}
                        className="rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-text"
                      >
                        {reviewingLang === lang.code ? "Fechar revisão" : "Revisar traduções"}
                      </button>
                      <button
                        onClick={() => handleRefresh(lang.code)}
                        disabled={isPending}
                        className="rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-text disabled:opacity-60"
                      >
                        {isPending ? "Atualizando..." : "Atualizar traduções"}
                      </button>
                      <button
                        onClick={() => setConfirmingRemove(lang.code)}
                        disabled={isPending}
                        className="rounded-lg border border-danger/40 px-3 py-1.5 text-sm font-medium text-danger disabled:opacity-60"
                      >
                        Remover
                      </button>
                    </>
                  ) : (
                    <Button size="sm" onClick={() => handleAcquire(lang.code)} disabled={!apiConfigured} loading={isPending}>
                      {isPending ? "Traduzindo..." : "Adquirir"}
                    </Button>
                  )}
                </div>
              </div>

              {reviewingLang === lang.code && (
                <div className="mt-4 border-t border-border pt-4">
                  <TranslationReview language={lang.code} />
                </div>
              )}
            </Card>
          );
        })}
      </div>

      <ConfirmDialog
        request={
          confirmingRemove
            ? {
                message: `Remover o idioma "${EXTRA_LANGUAGES.find((l) => l.code === confirmingRemove)?.label}" do cardápio? O cliente deixa de poder escolher esse idioma. As traduções ficam guardadas, dá pra reativar depois sem traduzir tudo de novo.`,
                confirmLabel: "Remover",
                danger: true,
                onConfirm: () => handleRemove(confirmingRemove),
              }
            : null
        }
        onClose={() => setConfirmingRemove(null)}
      />
    </div>
  );
}
