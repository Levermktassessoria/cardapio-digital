"use client";

import { Button } from "@/components/ui/Button";

// Substitui window.confirm()/alert() — o diálogo nativo do navegador tem
// cara de permissão do sistema, não de parte do produto. Uso: const
// [confirming, setConfirming] = useState<{message, onConfirm} | null>(null);
// setConfirming({ message: "...", onConfirm: async () => { ... } }).

export type ConfirmRequest = {
  title?: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void | Promise<void>;
};

export function ConfirmDialog({
  request,
  onClose,
}: {
  request: ConfirmRequest | null;
  onClose: () => void;
}) {
  if (!request) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-xl bg-surface p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {request.title && <h3 className="mb-1.5 text-sm font-semibold text-text">{request.title}</h3>}
        <p className="text-sm text-text-muted">{request.message}</p>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant={request.danger ? "danger" : "primary"}
            size="sm"
            onClick={async () => {
              await request.onConfirm();
              onClose();
            }}
          >
            {request.confirmLabel ?? "Confirmar"}
          </Button>
        </div>
      </div>
    </div>
  );
}
