"use client";

import { useState } from "react";
import { createTable } from "@/lib/actions/tables";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";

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
    <form onSubmit={submit} className="flex gap-2 rounded-xl border border-border bg-surface p-4">
      <Input
        value={label}
        onChange={(e) => setLabel(e.target.value)}
        placeholder="Nome da mesa (ex: Mesa 7, Balcão)"
        className="flex-1"
      />
      <Button type="submit" loading={pending}>
        Gerar QR code
      </Button>
    </form>
  );
}
