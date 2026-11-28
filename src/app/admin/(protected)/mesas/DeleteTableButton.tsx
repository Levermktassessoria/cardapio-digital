"use client";

import { useState } from "react";
import { deleteTable } from "@/lib/actions/tables";

export function DeleteTableButton({ tableId }: { tableId: string }) {
  const [pending, setPending] = useState(false);

  async function remove() {
    if (!confirm("Remover esta mesa? O QR code impresso deixará de funcionar.")) return;
    setPending(true);
    await deleteTable(tableId);
    setPending(false);
  }

  return (
    <button
      onClick={remove}
      disabled={pending}
      className="mt-2 w-full rounded-lg border px-3 py-1.5 text-xs text-red-600 disabled:opacity-50"
    >
      Remover mesa
    </button>
  );
}
