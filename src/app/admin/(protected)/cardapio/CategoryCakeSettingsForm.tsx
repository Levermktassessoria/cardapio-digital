"use client";

import { useState } from "react";
import { setCategoryCakeSettings } from "@/lib/actions/cake-builder";

export function CategoryCakeSettingsForm({
  categoryId,
  isCakeCategory,
  minAdvanceNoticeMinutes,
}: {
  categoryId: string;
  isCakeCategory: boolean;
  minAdvanceNoticeMinutes: number | null;
}) {
  const [checked, setChecked] = useState(isCakeCategory);
  const [hours, setHours] = useState(minAdvanceNoticeMinutes ? String(minAdvanceNoticeMinutes / 60) : "48");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function save(nextChecked: boolean, nextHours: string) {
    setPending(true);
    setSaved(false);
    setError(null);
    const result = await setCategoryCakeSettings(categoryId, { isCakeCategory: nextChecked, minAdvanceNoticeHours: nextHours });
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setSaved(true);
  }

  function onToggle(e: React.ChangeEvent<HTMLInputElement>) {
    const next = e.target.checked;
    setChecked(next);
    save(next, hours);
  }

  return (
    <div className="mb-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs dark:border-amber-800 dark:bg-amber-950">
      <label className="flex items-center gap-2 text-sm text-amber-900 dark:text-amber-200">
        <input type="checkbox" checked={checked} onChange={onToggle} disabled={pending} />
        Esta é a categoria de Bolos personalizados
      </label>
      {checked && (
        <div className="mt-2 flex flex-wrap items-center gap-2 text-amber-800 dark:text-amber-300">
          <span>Antecedência mínima de retirada:</span>
          <input
            type="number"
            min={1}
            step="0.5"
            value={hours}
            onChange={(e) => setHours(e.target.value)}
            onBlur={() => save(checked, hours)}
            className="w-20 rounded border border-border-input bg-surface px-2 py-1 text-text"
          />
          <span>horas</span>
        </div>
      )}
      {error && <p className="mt-1 text-danger">{error}</p>}
      {saved && !error && <span className="mt-1 block text-success">Salvo!</span>}
      <p className="mt-1 text-amber-700 dark:text-amber-400">
        Só existe uma categoria de bolos por restaurante — marcar aqui desmarca automaticamente de
        qualquer outra.
      </p>
    </div>
  );
}
