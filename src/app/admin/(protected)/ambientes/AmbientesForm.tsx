"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createEnvironment } from "@/lib/actions/environments";
import { Button } from "@/components/ui/Button";

export function AmbientesForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setPending(true);
    setError(null);
    const res = await createEnvironment(name);
    setPending(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setName("");
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-surface p-4">
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Nome do ambiente (ex: Bar, Balcão de pizza)"
        className="min-w-[220px] flex-1 rounded-lg border border-border-input bg-surface px-3 py-2 text-sm text-text"
      />
      <Button type="submit" loading={pending} disabled={pending}>
        {pending ? "Criando..." : "Criar ambiente"}
      </Button>
      {error && <p className="w-full text-sm text-danger">{error}</p>}
    </form>
  );
}
