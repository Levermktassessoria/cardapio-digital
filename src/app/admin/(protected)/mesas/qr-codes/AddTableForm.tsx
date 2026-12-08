"use client";

import { useState } from "react";
import { createTable } from "@/lib/actions/tables";

export function AddTableForm() {
  const [label, setLabel] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!label.trim()) return;
    setPending(true);
    await createTable(label.trim());
    setLabel("");
    setPending(false);
  }

  return (
    <form onSubmit={submit} className="flex gap-2 rounded-xl border bg-white p-4">
      <input
        value={label}
        onChange={(e) => setLabel(e.target.value)}
        placeholder="Nome da mesa (ex: Mesa 7, Balcão)"
        className="flex-1 rounded-lg border px-3 py-2 text-sm"
      />
      <button
        disabled={pending}
        className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
      >
        Gerar QR code
      </button>
    </form>
  );
}
