"use client";

import { useState } from "react";
import { deleteTable } from "@/lib/actions/tables";
import { ConfirmDialog, type ConfirmRequest } from "@/components/ConfirmDialog";

export function DeleteTableButton({ tableId }: { tableId: string }) {
  const [pending, setPending] = useState(false);
  const [confirming, setConfirming] = useState<ConfirmRequest | null>(null);

  function remove() {
    setConfirming({
      message: "Remover esta mesa? O QR code impresso deixará de funcionar.",
      confirmLabel: "Remover",
      danger: true,
      onConfirm: async () => {
        setPending(true);
        await deleteTable(tableId);
        setPending(false);
      },
    });
  }

  return (
    <>
      <button
        onClick={remove}
        disabled={pending}
        className="mt-2 w-full rounded-lg border border-border px-3 py-1.5 text-xs text-danger disabled:opacity-50"
      >
        Remover mesa
      </button>
      <ConfirmDialog request={confirming} onClose={() => setConfirming(null)} />
    </>
  );
}
