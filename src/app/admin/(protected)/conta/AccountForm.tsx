"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import { updateMyAccount } from "@/lib/actions/account";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";

export function AccountForm({ initialName, initialEmail }: { initialName: string; initialEmail: string }) {
  const { update } = useSession();
  const [name, setName] = useState(initialName);
  const [email, setEmail] = useState(initialEmail);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setMessage(null);
    const res = await updateMyAccount({ name, email, currentPassword, newPassword });
    setPending(false);
    if (!res.ok) {
      setMessage({ ok: false, text: res.error });
      return;
    }
    await update({ action: "refresh_account" });
    setCurrentPassword("");
    setNewPassword("");
    setMessage({ ok: true, text: "Dados atualizados." });
  }

  return (
    <form onSubmit={submit} className="max-w-md space-y-4 rounded-lg border border-border bg-surface p-6 shadow-card">
      <Input label="Nome" required value={name} onChange={(e) => setName(e.target.value)} />
      <Input
        label="Email (login)"
        type="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <Input
        label="Nova password (opcional)"
        type="password"
        minLength={6}
        value={newPassword}
        onChange={(e) => setNewPassword(e.target.value)}
        placeholder="Deixe em branco pra não trocar"
      />
      <Input
        label="Password atual (pra confirmar)"
        type="password"
        required
        value={currentPassword}
        onChange={(e) => setCurrentPassword(e.target.value)}
      />
      {message && <p className={`text-sm ${message.ok ? "text-success" : "text-danger"}`}>{message.text}</p>}
      <Button type="submit" loading={pending} className="w-full">
        {pending ? "Salvando..." : "Salvar"}
      </Button>
    </form>
  );
}
