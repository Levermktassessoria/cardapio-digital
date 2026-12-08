"use client";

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
        className="w-full max-w-sm rounded-xl bg-white p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {request.title && <h3 className="mb-1.5 text-sm font-semibold text-neutral-900">{request.title}</h3>}
        <p className="text-sm text-neutral-600">{request.message}</p>
        <div className="mt-4 flex justify-end gap-2">
          <button
            onClick={onClose}
            className="touch-manipulation rounded-lg border px-3 py-1.5 text-sm text-neutral-600 hover:bg-neutral-50"
          >
            Cancelar
          </button>
          <button
            onClick={async () => {
              await request.onConfirm();
              onClose();
            }}
            className={`touch-manipulation rounded-lg px-3 py-1.5 text-sm font-medium text-white ${
              request.danger ? "bg-red-600 hover:bg-red-700" : "bg-neutral-900 hover:bg-neutral-800"
            }`}
          >
            {request.confirmLabel ?? "Confirmar"}
          </button>
        </div>
      </div>
    </div>
  );
}
