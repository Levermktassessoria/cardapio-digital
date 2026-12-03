"use client";

import { useEffect, useState } from "react";
import type { Lang } from "@/lib/i18n";
import { listTranslationsForReview, updateTranslation } from "@/lib/actions/languages";

type Row = { entityType: string; entityId: string; field: string; original: string; translated: string; group: string };

function ReviewRow({ row, language }: { row: Row; language: Lang }) {
  const [value, setValue] = useState(row.translated);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  async function save() {
    setSaving(true);
    setSaved(false);
    await updateTranslation(row.entityType, row.entityId, row.field, language, value);
    setSaving(false);
    setSaved(true);
  }

  return (
    <div className="grid grid-cols-1 gap-1.5 rounded-lg border p-2.5 sm:grid-cols-2 sm:items-center sm:gap-3">
      <p className="text-sm text-neutral-500">{row.original}</p>
      <div className="flex items-center gap-2">
        <input
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setSaved(false);
          }}
          className="w-full rounded-lg border px-2 py-1.5 text-sm"
        />
        <button
          onClick={save}
          disabled={saving}
          className="shrink-0 rounded-lg bg-neutral-900 px-2.5 py-1.5 text-xs font-medium text-white disabled:opacity-60"
        >
          {saving ? "..." : "Salvar"}
        </button>
        {saved && <span className="shrink-0 text-xs text-green-700">✓</span>}
      </div>
    </div>
  );
}

export function TranslationReview({ language }: { language: Lang }) {
  const [rows, setRows] = useState<Row[] | null>(null);

  useEffect(() => {
    listTranslationsForReview(language).then(setRows);
  }, [language]);

  if (rows === null) return <p className="text-sm text-neutral-400">Carregando...</p>;
  if (rows.length === 0) return <p className="text-sm text-neutral-400">Nada pra traduzir ainda.</p>;

  const groups = Array.from(new Set(rows.map((r) => r.group)));

  return (
    <div className="space-y-4">
      <p className="text-xs text-neutral-400">
        Texto original em português à esquerda, tradução à direita — edite e clique em Salvar pra corrigir algo que a
        IA traduziu diferente do que você queria.
      </p>
      {groups.map((group) => (
        <div key={group}>
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-neutral-500">{group}</p>
          <div className="space-y-1.5">
            {rows
              .filter((r) => r.group === group)
              .map((row) => (
                <ReviewRow key={`${row.entityType}:${row.entityId}:${row.field}`} row={row} language={language} />
              ))}
          </div>
        </div>
      ))}
    </div>
  );
}
