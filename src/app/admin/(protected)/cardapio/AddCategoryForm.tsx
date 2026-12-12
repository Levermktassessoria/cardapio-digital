"use client";

import { useRef, useState } from "react";
import { createCategory } from "@/lib/actions/menu";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";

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
    <form onSubmit={submit} className="flex gap-2 rounded-xl border border-border bg-surface p-4">
      <Input
        ref={inputRef}
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Nova categoria (ex: Petiscos)"
        className="flex-1"
      />
      <Button type="submit" loading={pending}>
        Adicionar
      </Button>
    </form>
  );
}
