"use client";

import { useEffect, useState } from "react";
import { deleteTable, updateTableShape, getTableSessionOrders, type TableSessionOrderView } from "@/lib/actions/tables";
import { formatCents } from "@/lib/money";
import { ConfirmDialog, type ConfirmRequest } from "@/components/ConfirmDialog";
import { FilterPill } from "@/components/ui/FilterPill";
import { tableVisualState } from "./TableMarker";
import type { TableRow } from "./FloorPlanCanvas";

const ORDER_STATUS_LABEL: Record<string, string> = {
  RECEIVED: "Recebido",
  PREPARING: "Em preparação",
  READY: "Pronto",
  DELIVERED: "Entregue",
  PENDING_CONFIRMATION: "Confirmando",
  AWAITING_RODIZIO_APPROVAL: "Aguardando aprovação",
};

// Card único de detalhes, aberto tanto pelo clique numa mesa do quadro
// quanto numa linha da lista — sempre como modal centralizado (nunca
// ancorado perto da mesa): não existe lógica de colisão com mesas vizinhas
// no quadro, e um modal fixo funciona igual pros dois gatilhos (uma linha
// da lista não tem nenhuma posição no quadro pra ancorar perto de).
export function TableDetailModal({
  table,
  onClose,
  onStartRename,
  onDeleted,
  onShapeChanged,
  onApproveSession,
  onDeclineSession,
  onResolveCall,
  onReleaseTable,
  onAcceptRodizio,
  onDeclineRodizio,
}: {
  table: TableRow | null;
  onClose: () => void;
  onStartRename: (tableId: string) => void;
  onDeleted: (tableId: string) => void;
  onShapeChanged: (tableId: string, shape: "ROUND" | "SQUARE") => void;
  onApproveSession: (tableId: string) => void;
  onDeclineSession: (tableId: string) => void;
  onResolveCall: (tableCode: string, type: "WAITER" | "BILL") => void;
  onReleaseTable: (tableId: string) => Promise<{ ok: boolean; error?: string }>;
  onAcceptRodizio: (orderId: string, tableId: string) => Promise<{ ok: boolean; error?: string }>;
  onDeclineRodizio: (orderId: string, tableId: string) => Promise<{ ok: boolean; error?: string }>;
}) {
  const [confirming, setConfirming] = useState<ConfirmRequest | null>(null);
  const [releaseError, setReleaseError] = useState<string | null>(null);
  const [rodizioError, setRodizioError] = useState<string | null>(null);
  const [rodizioPending, setRodizioPending] = useState(false);
  const [sessionOrders, setSessionOrders] = useState<TableSessionOrderView[] | null>(null);
  const [sessionTotalCents, setSessionTotalCents] = useState(0);

  // Busca de novo toda vez que abre uma mesa diferente (ou essa mesma mesa
  // é reaberta) — resumo da sessão ATUAL, não um histórico que precisa
  // ficar vivo com polling; o dono abre o modal, dá uma olhada, decide.
  useEffect(() => {
    setSessionOrders(null);
    if (!table) return;
    getTableSessionOrders(table.id).then(({ orders, totalCents }) => {
      setSessionOrders(orders);
      setSessionTotalCents(totalCents);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [table?.id, table?.sessionStatus]);

  if (!table) return null;

  async function handleAcceptRodizio() {
    if (!table!.pendingRodizioOrderId) return;
    setRodizioPending(true);
    setRodizioError(null);
    const result = await onAcceptRodizio(table!.pendingRodizioOrderId, table!.id);
    setRodizioPending(false);
    if (!result.ok) setRodizioError(result.error ?? "Não foi possível aceitar.");
    else onClose();
  }

  async function handleDeclineRodizio() {
    if (!table!.pendingRodizioOrderId) return;
    setRodizioPending(true);
    setRodizioError(null);
    const result = await onDeclineRodizio(table!.pendingRodizioOrderId, table!.id);
    setRodizioPending(false);
    if (!result.ok) setRodizioError(result.error ?? "Não foi possível recusar.");
    else onClose();
  }

  async function handleSetShape(shape: "ROUND" | "SQUARE") {
    if (shape === table!.shape) return;
    await updateTableShape(table!.id, shape);
    onShapeChanged(table!.id, shape);
  }

  function handleDelete() {
    setConfirming({
      title: "Remover mesa",
      message:
        table!.orderStatus !== "LIVRE"
          ? "Essa mesa tem pedido em aberto. Remover mesmo assim? O QR code impresso deixará de funcionar."
          : "Remover esta mesa? O QR code impresso deixará de funcionar.",
      confirmLabel: "Remover",
      danger: true,
      onConfirm: async () => {
        await deleteTable(table!.id);
        onDeleted(table!.id);
        onClose();
      },
    });
  }

  function handleRelease() {
    setConfirming({
      title: "Liberar mesa",
      message: "Liberar esta mesa? Isso limpa avisos pendentes e o carrinho não enviado.",
      confirmLabel: "Liberar",
      onConfirm: async () => {
        setReleaseError(null);
        const result = await onReleaseTable(table!.id);
        if (!result.ok) setReleaseError(result.error ?? "Não foi possível liberar a mesa.");
        else onClose();
      },
    });
  }

  const isPending = table.sessionStatus === "PENDENTE";
  const visual = tableVisualState(table);

  return (
    <>
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
        <div
          className="w-full max-w-sm rounded-xl bg-surface p-5 shadow-xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-start justify-between">
            <div>
              <h3 className="text-base font-semibold text-text">{table.label}</h3>
              <p className={`mt-0.5 inline-block rounded-full px-2 py-0.5 text-xs font-medium ${visual.cardClass}`}>
                {visual.label}
              </p>
            </div>
            <button onClick={onClose} className="touch-manipulation text-text-muted hover:text-text">
              ✕
            </button>
          </div>

          {table.sessionStatus === "ABERTA" && (
            <div className="mt-3 rounded-lg border border-border bg-bg p-3">
              <p className="mb-1.5 text-xs font-medium text-text-muted">Pedidos desta sessão</p>
              {sessionOrders === null && <p className="text-xs text-text-muted">Carregando...</p>}
              {sessionOrders !== null && sessionOrders.length === 0 && (
                <p className="text-xs text-text-muted">Nenhum pedido ainda.</p>
              )}
              {sessionOrders !== null && sessionOrders.length > 0 && (
                <>
                  <ul className="space-y-1">
                    {sessionOrders.flatMap((order) =>
                      order.items.map((item) => (
                        <li key={item.id} className="flex items-center justify-between text-sm text-text">
                          <span>
                            {item.quantity}x {item.nameSnapshot}
                          </span>
                          <span className="text-xs text-text-muted">{ORDER_STATUS_LABEL[order.status] ?? order.status}</span>
                        </li>
                      ))
                    )}
                  </ul>
                  <div className="mt-2 flex items-center justify-between border-t border-border pt-2 text-sm font-semibold text-text">
                    <span>Total</span>
                    <span>{formatCents(sessionTotalCents)}</span>
                  </div>
                </>
              )}
            </div>
          )}

          {releaseError && (
            <p className="mt-3 rounded-lg bg-danger/10 p-2 text-xs text-danger">{releaseError}</p>
          )}

          {isPending && (
            <div className="mt-4 flex gap-2">
              <button
                onClick={() => {
                  onApproveSession(table.id);
                  onClose();
                }}
                className="touch-manipulation flex-1 rounded-lg bg-success px-3 py-2 text-sm font-medium text-on-accent hover:brightness-110"
              >
                ✓ Aprovar acesso
              </button>
              <button
                onClick={() => {
                  onDeclineSession(table.id);
                  onClose();
                }}
                className="touch-manipulation flex-1 rounded-lg border border-border px-3 py-2 text-sm font-medium text-text-muted hover:bg-bg"
              >
                Recusar
              </button>
            </div>
          )}

          {table.pendingRodizioOrderId && (
            <div className="mt-4 rounded-lg bg-purple-50 p-3 dark:bg-purple-950">
              <p className="mb-2 text-sm text-purple-800 dark:text-purple-300">🍣 Mesa pediu Rodízio — aceitar e liberar?</p>
              {rodizioError && <p className="mb-2 text-xs text-danger">{rodizioError}</p>}
              <div className="flex gap-2">
                <button
                  onClick={handleAcceptRodizio}
                  disabled={rodizioPending}
                  className="touch-manipulation flex-1 rounded-lg bg-success px-3 py-2 text-sm font-medium text-on-accent hover:brightness-110 disabled:opacity-60"
                >
                  ✓ Aceitar
                </button>
                <button
                  onClick={handleDeclineRodizio}
                  disabled={rodizioPending}
                  className="touch-manipulation flex-1 rounded-lg border border-border px-3 py-2 text-sm font-medium text-text-muted hover:bg-bg disabled:opacity-60"
                >
                  Recusar
                </button>
              </div>
            </div>
          )}

          {table.callWaiterAt && (
            <button
              onClick={() => {
                onResolveCall(table.code, "WAITER");
                onClose();
              }}
              className="touch-manipulation mt-3 flex w-full items-center justify-between rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-300"
            >
              <span>🔔 Chamando o funcionário</span>
              <span className="font-semibold text-success">✓ Resolver</span>
            </button>
          )}
          {table.requestBillAt && (
            <button
              onClick={() => {
                onResolveCall(table.code, "BILL");
                onClose();
              }}
              className="touch-manipulation mt-3 flex w-full items-center justify-between rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-300"
            >
              <span>🧾 Pedindo a conta</span>
              <span className="font-semibold text-success">✓ Resolver</span>
            </button>
          )}

          <div className="mt-4 space-y-2 border-t border-border pt-4">
            <button
              onClick={() => {
                onStartRename(table.id);
                onClose();
              }}
              className="touch-manipulation block w-full rounded-lg px-2 py-1.5 text-left text-sm text-text hover:bg-bg"
            >
              ✏️ Renomear
            </button>

            <div className="flex gap-1 px-2 py-1">
              <FilterPill selected={table.shape === "ROUND"} onClick={() => handleSetShape("ROUND")} className="flex-1">
                ⭕ Redonda
              </FilterPill>
              <FilterPill selected={table.shape === "SQUARE"} onClick={() => handleSetShape("SQUARE")} className="flex-1">
                ⬜ Quadrada
              </FilterPill>
            </div>

            <a
              href={`/admin/mesas-imprimir?tableId=${table.id}`}
              target="_blank"
              rel="noreferrer"
              className="touch-manipulation block w-full rounded-lg px-2 py-1.5 text-left text-sm text-text hover:bg-bg"
            >
              🖨️ Imprimir QR code
            </a>

            {table.sessionStatus === "ABERTA" && (
              <button
                onClick={handleRelease}
                className="touch-manipulation block w-full rounded-lg px-2 py-1.5 text-left text-sm text-sky-700 hover:bg-sky-50 dark:text-sky-300 dark:hover:bg-sky-950"
              >
                🔓 Liberar mesa
              </button>
            )}

            <button
              onClick={handleDelete}
              className="touch-manipulation block w-full rounded-lg px-2 py-1.5 text-left text-sm text-danger hover:bg-danger/10"
            >
              🗑️ Remover mesa
            </button>
          </div>
        </div>
      </div>
      <ConfirmDialog request={confirming} onClose={() => setConfirming(null)} />
    </>
  );
}
