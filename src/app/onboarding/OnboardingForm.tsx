"use client";

import { useState } from "react";
import { createRestaurantTenant, type OnboardingResult } from "@/lib/actions/onboarding";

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
  const [restaurantName, setRestaurantName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [ownerPassword, setOwnerPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<OnboardingResult | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setResult(null);
    const res = await createRestaurantTenant({ agencySecret, restaurantName, ownerEmail, ownerPassword });
    setPending(false);
    setResult(res);
    if (res.ok) {
      setRestaurantName("");
      setOwnerEmail("");
      setOwnerPassword("");
    }
  }

  if (result?.ok) {
    return (
      <div className="space-y-3 rounded-xl border bg-white p-6 text-sm text-neutral-900">
        <p className="font-medium text-green-700">Cliente criado! Mande isto pra ele:</p>
        <div>
          <p className="text-neutral-600">Link do painel (login que ele já tem):</p>
          <p className="break-all font-mono text-xs text-neutral-900">{result.loginUrl}</p>
        </div>
        <div>
          <p className="text-neutral-600">Cardápio (mesas são geradas por ele em Mesas/QR codes):</p>
          <p className="break-all font-mono text-xs text-neutral-900">{result.menuUrl}</p>
        </div>
        <div>
          <p className="text-neutral-600">Tela da cozinha:</p>
          <p className="break-all font-mono text-xs text-neutral-900">{result.kitchenUrl}</p>
        </div>
        <button
          onClick={() => setResult(null)}
          className="mt-2 rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white"
        >
          Cadastrar outro cliente
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-xl border bg-white p-6">
      <PasswordField label="Senha da agência" value={agencySecret} onChange={setAgencySecret} />
      <div>
        <label className="mb-1 block text-sm text-neutral-600">Nome do restaurante</label>
        <input
          required
          value={restaurantName}
          onChange={(e) => setRestaurantName(e.target.value)}
          className="w-full rounded-lg border px-3 py-2 text-sm text-neutral-900"
        />
      </div>
      <div>
        <label className="mb-1 block text-sm text-neutral-600">Email do dono (login dele)</label>
        <input
          type="email"
          required
          value={ownerEmail}
          onChange={(e) => setOwnerEmail(e.target.value)}
          className="w-full rounded-lg border px-3 py-2 text-sm text-neutral-900"
        />
      </div>
      <PasswordField label="Password do dono" value={ownerPassword} onChange={setOwnerPassword} minLength={6} />
      {result && !result.ok && <p className="text-sm text-red-600">{result.error}</p>}
      <button
        disabled={pending}
        className="w-full rounded-lg bg-neutral-900 py-2 font-medium text-white disabled:opacity-60"
      >
        {pending ? "Criando..." : "Criar cliente"}
      </button>
    </form>
  );
}
