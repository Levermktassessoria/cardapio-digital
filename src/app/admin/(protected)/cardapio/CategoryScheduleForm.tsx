"use client";

import { useState } from "react";
import { setCategorySchedule } from "@/lib/actions/menu";

export function CategoryScheduleForm({
  categoryId,
  startTime,
  endTime,
}: {
  categoryId: string;
  startTime: string | null;
  endTime: string | null;
}) {
  const [start, setStart] = useState(startTime ?? "");
  const [end, setEnd] = useState(endTime ?? "");
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);

  async function save() {
    setPending(true);
    setSaved(false);
    await setCategorySchedule(categoryId, start, end);
    setPending(false);
    setSaved(true);
  }

  function clear() {
    setStart("");
    setEnd("");
    setPending(true);
    setCategorySchedule(categoryId, "", "").finally(() => setPending(false));
  }

  return (
    <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-text-muted">
      <span>Mostrar primeiro das</span>
      <input
        type="time"
        value={start}
        onChange={(e) => setStart(e.target.value)}
        className="rounded border border-border-input bg-surface px-2 py-1 text-text"
      />
      <span>às</span>
      <input
        type="time"
        value={end}
        onChange={(e) => setEnd(e.target.value)}
        className="rounded border border-border-input bg-surface px-2 py-1 text-text"
      />
      <button onClick={save} disabled={pending} className="rounded border border-border px-2 py-1 font-medium text-text disabled:opacity-50">
        Salvar horário
      </button>
      {(start || end) && (
        <button onClick={clear} disabled={pending} className="text-text-muted underline disabled:opacity-50">
          Limpar
        </button>
      )}
      {saved && <span className="text-success">Salvo!</span>}
    </div>
  );
}
