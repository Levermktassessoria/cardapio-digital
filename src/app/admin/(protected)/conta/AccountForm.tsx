"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import { updateMyAccount } from "@/lib/actions/account";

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
    <form onSubmit={submit} className="max-w-md space-y-4 rounded-xl border bg-white p-6">
      <div>
        <label className="mb-1 block text-sm text-neutral-600">Nome</label>
        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full rounded-lg border px-3 py-2 text-sm text-neutral-900"
        />
      </div>
      <div>
        <label className="mb-1 block text-sm text-neutral-600">Email (login)</label>
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full rounded-lg border px-3 py-2 text-sm text-neutral-900"
        />
      </div>
      <div>
        <label className="mb-1 block text-sm text-neutral-600">Nova password (opcional)</label>
        <input
          type="password"
          minLength={6}
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          placeholder="Deixe em branco pra não trocar"
          className="w-full rounded-lg border px-3 py-2 text-sm text-neutral-900"
        />
      </div>
      <div>
        <label className="mb-1 block text-sm text-neutral-600">Password atual (pra confirmar)</label>
        <input
          type="password"
          required
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          className="w-full rounded-lg border px-3 py-2 text-sm text-neutral-900"
        />
      </div>
      {message && (
        <p className={`text-sm ${message.ok ? "text-green-700" : "text-red-600"}`}>{message.text}</p>
      )}
      <button
        disabled={pending}
        className="w-full rounded-lg bg-neutral-900 py-2 text-sm font-medium text-white disabled:opacity-60"
      >
        {pending ? "Salvando..." : "Salvar"}
      </button>
    </form>
  );
}
