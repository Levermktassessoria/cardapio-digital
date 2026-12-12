"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient, type CreateClientResult } from "@/lib/actions/super-admin";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";

export function ClientesForm() {
  const router = useRouter();
  const [clientName, setClientName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [ownerPassword, setOwnerPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<CreateClientResult | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setResult(null);
    const res = await createClient({ clientName, ownerEmail, ownerPassword });
    setPending(false);
    setResult(res);
    if (res.ok) {
      setClientName("");
      setOwnerEmail("");
      setOwnerPassword("");
      router.refresh();
    }
  }

  if (result?.ok) {
    return (
      <div className="space-y-3 rounded-xl border border-border bg-surface p-6 text-sm text-text">
        <p className="font-medium text-success">Cliente criado! Mande isto pra ele:</p>
        <div>
          <p className="text-text-muted">Link do painel (login que ele já tem):</p>
          <p className="break-all font-mono text-xs text-text">{result.loginUrl}</p>
        </div>
        <div>
          <p className="text-text-muted">Cardápio (mesas são geradas por ele em Mesas/QR codes):</p>
          <p className="break-all font-mono text-xs text-text">{result.menuUrl}</p>
        </div>
        <div>
          <p className="text-text-muted">Tela da cozinha:</p>
          <p className="break-all font-mono text-xs text-text">{result.kitchenUrl}</p>
        </div>
        <Button onClick={() => setResult(null)} className="mt-2">
          Cadastrar outro cliente
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-xl border border-border bg-surface p-6">
      <Input label="Nome do cliente (restaurante)" required value={clientName} onChange={(e) => setClientName(e.target.value)} />
      <Input
        label="Email do dono (login dele)"
        type="email"
        required
        value={ownerEmail}
        onChange={(e) => setOwnerEmail(e.target.value)}
      />
      <Input
        label="Password do dono"
        type="text"
        required
        minLength={6}
        value={ownerPassword}
        onChange={(e) => setOwnerPassword(e.target.value)}
      />
      {result && !result.ok && <p className="text-sm text-danger">{result.error}</p>}
      <Button type="submit" loading={pending} className="w-full">
        {pending ? "Criando..." : "Criar cliente"}
      </Button>
    </form>
  );
}
