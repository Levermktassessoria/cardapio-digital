"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { deleteEnvironment } from "@/lib/actions/environments";

export function DeleteEnvironmentButton({ environmentId }: { environmentId: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    if (!confirm("Remover este ambiente?")) return;
    setPending(true);
    setError(null);
    const res = await deleteEnvironment(environmentId);
    setPending(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    router.refresh();
  }

  return (
    <div>
      <button
        onClick={remove}
        disabled={pending}
        className="rounded-lg border border-border px-2 py-1 text-xs text-danger disabled:opacity-50"
      >
        Remover
      </button>
      {error && <p className="mt-1 text-xs text-danger">{error}</p>}
    </div>
  );
}
