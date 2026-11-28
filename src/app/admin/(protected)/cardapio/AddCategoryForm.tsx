"use client";

import { useRef, useState } from "react";
import { createCategory } from "@/lib/actions/menu";

export function AddCategoryForm() {
  const [name, setName] = useState("");
  const [pending, setPending] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setPending(true);
    await createCategory(name.trim());
    setName("");
    setPending(false);
    inputRef.current?.focus();
  }

  return (
    <form onSubmit={submit} className="flex gap-2 rounded-xl border bg-white p-4">
      <input
        ref={inputRef}
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Nova categoria (ex: Petiscos)"
        className="flex-1 rounded-lg border px-3 py-2 text-sm"
      />
      <button
        disabled={pending}
        className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
      >
        Adicionar
      </button>
    </form>
  );
}
