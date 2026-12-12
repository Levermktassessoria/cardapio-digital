"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { resetOwnerPassword } from "@/lib/actions/super-admin";
import { Button } from "@/components/ui/Button";

export function ResetOwnerPasswordButton({
  restaurantId,
  restaurantName,
  ownerEmail,
}: {
  restaurantId: string;
  restaurantName: string;
  ownerEmail: string | null;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!ownerEmail) return null;

  function reset() {
    setOpen(false);
    setNewPassword("");
    setVisible(false);
    setError(null);
  }

  async function submit() {
    setPending(true);
    setError(null);
    const result = await resetOwnerPassword(restaurantId, newPassword);
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    reset();
    router.refresh();
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="rounded-lg border border-border px-2 py-1 text-xs font-medium text-text hover:bg-bg"
      >
        Redefinir senha
      </button>

      {open && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center bg-black/50 p-4"
          onClick={reset}
        >
          <div className="w-full max-w-sm rounded-2xl bg-surface p-6" onClick={(e) => e.stopPropagation()}>
            <p className="text-sm text-text">
              Nova senha pro dono de <strong>{restaurantName}</strong> ({ownerEmail})
            </p>
            <p className="mt-1 text-xs text-text-muted">
              Isso troca a senha de login dele direto — não precisa que ele lembre a senha antiga.
            </p>
            <div className="mt-3 flex gap-2">
              <input
                type={visible ? "text" : "password"}
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Nova senha (mín. 6 caracteres)"
                className="w-full rounded-lg border border-border-input bg-surface px-3 py-2 text-sm text-text"
                autoFocus
              />
              <button
                type="button"
                onClick={() => setVisible((v) => !v)}
                className="shrink-0 rounded-lg border border-border px-3 text-sm text-text-muted"
              >
                {visible ? "Ocultar" : "Ver"}
              </button>
            </div>
            {error && <p className="mt-2 text-sm text-danger">{error}</p>}
            <div className="mt-5 flex gap-2">
              <Button variant="ghost" onClick={reset} className="flex-1">
                Cancelar
              </Button>
              <Button onClick={submit} disabled={newPassword.trim().length < 6} loading={pending} className="flex-1">
                {pending ? "Salvando..." : "Salvar nova senha"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
