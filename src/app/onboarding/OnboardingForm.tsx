"use client";

import { useState } from "react";
import { createAgencyAdmin, type CreateAgencyAdminResult } from "@/lib/actions/onboarding";

function PasswordField({
  label,
  value,
  onChange,
  minLength,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  minLength?: number;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <label className="mb-1 block text-sm text-neutral-600">{label}</label>
      <div className="flex gap-2">
        <input
          type={visible ? "text" : "password"}
          required
          minLength={minLength}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full rounded-lg border px-3 py-2 text-sm text-neutral-900"
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className="shrink-0 rounded-lg border px-3 text-sm text-neutral-600"
        >
          {visible ? "Ocultar" : "Ver"}
        </button>
      </div>
    </div>
  );
}

export function OnboardingForm() {
  const [agencySecret, setAgencySecret] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<CreateAgencyAdminResult | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setResult(null);
    const res = await createAgencyAdmin({ agencySecret, name, email, password });
    setPending(false);
    setResult(res);
    if (res.ok) {
      setName("");
      setEmail("");
      setPassword("");
    }
  }

  if (result?.ok) {
    return (
      <div className="space-y-3 rounded-xl border bg-white p-6 text-sm text-neutral-900">
        <p className="font-medium text-green-700">Conta criada!</p>
        <a
          href={result.loginUrl}
          className="block rounded-lg bg-neutral-900 py-2 text-center text-sm font-medium text-white"
        >
          Entrar agora →
        </a>
        <button
          onClick={() => setResult(null)}
          className="w-full rounded-lg border px-4 py-2 text-sm font-medium text-neutral-700"
        >
          Criar outro acesso
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-xl border bg-white p-6">
      <PasswordField label="Senha da agência" value={agencySecret} onChange={setAgencySecret} />
      <div>
        <label className="mb-1 block text-sm text-neutral-600">Seu nome</label>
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
      <PasswordField label="Password" value={password} onChange={setPassword} minLength={6} />
      {result && !result.ok && <p className="text-sm text-red-600">{result.error}</p>}
      <button
        disabled={pending}
        className="w-full rounded-lg bg-neutral-900 py-2 font-medium text-white disabled:opacity-60"
      >
        {pending ? "Criando..." : "Criar acesso"}
      </button>
    </form>
  );
}
