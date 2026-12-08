"use client";

import { useEffect, useRef, useState } from "react";
import { useControls } from "react-zoom-pan-pinch";
import { deleteTable, renameTable, updateTableShape } from "@/lib/actions/tables";

export type TableMarkerView = {
  id: string;
  code: string;
  label: string;
  posX: number;
  posY: number;
  shape: "ROUND" | "SQUARE";
  callWaiterAt: string | null;
  requestBillAt: string | null;
  sessionStatus: "LIVRE" | "PENDENTE" | "ABERTA";
  orderStatus: "LIVRE" | "A_PEDIR" | "OCUPADA";
};

const ORDER_STATUS_LABEL: Record<TableMarkerView["orderStatus"], string> = {
  LIVRE: "Livre",
  A_PEDIR: "A pedir",
  OCUPADA: "Ocupada",
};

const ORDER_STATUS_CLASS: Record<TableMarkerView["orderStatus"], string> = {
  LIVRE: "border-green-300 bg-green-50 text-green-700",
  A_PEDIR: "border-orange-300 bg-orange-50 text-orange-700",
  OCUPADA: "border-red-300 bg-red-50 text-red-700",
};

const ORDER_STATUS_LABEL_CLASS: Record<TableMarkerView["orderStatus"], string> = {
  LIVRE: "text-green-700",
  A_PEDIR: "text-orange-700",
  OCUPADA: "text-red-700",
};

// Limiar de movimento antes de considerar "arrastando" em vez de "toque" —
// sem isso, um toque simples pra abrir o popover de editar já mexe a mesa
// um pouco, e um arrasto de verdade às vezes também dispara o clique ao
// soltar. Mesmo espírito do handleTap do KdsBoard.tsx (toque vs. duplo
// toque), aqui é toque vs. arrasto.
const DRAG_THRESHOLD = 5;

export function TableMarker({
  table,
  onDragEnd,
  isEditing,
  onStartRename,
  onFinishRename,
  onDeleted,
  onShapeChanged,
  onApproveSession,
  onResolveCall,
  onReleaseTable,
}: {
  table: TableMarkerView;
  onDragEnd: (tableId: string, posX: number, posY: number) => void;
  isEditing: boolean;
  onStartRename: (tableId: string) => void;
  onFinishRename: (tableId: string, label: string) => void;
  onDeleted: (tableId: string) => void;
  onShapeChanged: (tableId: string, shape: "ROUND" | "SQUARE") => void;
  onApproveSession: (tableId: string) => void;
  onResolveCall: (tableCode: string, type: "WAITER" | "BILL") => void;
  onReleaseTable: (tableId: string) => void;
}) {
  const { clientToContent } = useControls();
  const posRef = useRef({ x: table.posX, y: table.posY });
  const [renderPos, setRenderPos] = useState(posRef.current);
  const dragStartRef = useRef<{ startContentX: number; startContentY: number; startX: number; startY: number } | null>(
    null
  );
  const movedRef = useRef(false);
  const [showPopover, setShowPopover] = useState(false);
  const [nameDraft, setNameDraft] = useState(table.label);
  const markerRef = useRef<HTMLDivElement>(null);

  // sincroniza com o servidor quando NÃO está no meio de um arrasto —
  // evita que o polling de status sobrescreva a posição enquanto arrasta
  useEffect(() => {
    if (!dragStartRef.current) {
      posRef.current = { x: table.posX, y: table.posY };
      setRenderPos(posRef.current);
    }
  }, [table.posX, table.posY]);

  function onPointerDown(e: React.PointerEvent) {
    e.stopPropagation();
    // nunca deixa um erro de captura (acontece em alguns navegadores/
    // dispositivos) interromper o resto do gesto — sem isso, uma exceção
    // aqui impede até o clique simples (abrir o popover) de funcionar
    try {
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // segue sem captura — o arrasto ainda funciona via onPointerMove,
      // só perde a garantia de continuar recebendo eventos fora do alvo
    }
    const pt = clientToContent(e.clientX, e.clientY);
    dragStartRef.current = { startContentX: pt.x, startContentY: pt.y, startX: posRef.current.x, startY: posRef.current.y };
    movedRef.current = false;
  }

  function onPointerMove(e: React.PointerEvent) {
    if (!dragStartRef.current) return;
    const pt = clientToContent(e.clientX, e.clientY);
    const dx = pt.x - dragStartRef.current.startContentX;
    const dy = pt.y - dragStartRef.current.startContentY;
    if (Math.abs(dx) > DRAG_THRESHOLD || Math.abs(dy) > DRAG_THRESHOLD) movedRef.current = true;
    const next = { x: dragStartRef.current.startX + dx, y: dragStartRef.current.startY + dy };
    posRef.current = next;
    setRenderPos(next);
  }

  // Prioridade do toque simples (sem arrastar): 1) mesa pedindo acesso
  // (pisca) → aprova na hora, sem popup de confirmar; 2) mesa chamando o
  // empregado/pedindo a conta → resolve o aviso; 3) nada pendente → abre o
  // popover normal (renomear/forma/apagar/imprimir).
  function handleTap() {
    if (table.sessionStatus === "PENDENTE") {
      onApproveSession(table.id);
      return;
    }
    if (table.callWaiterAt) onResolveCall(table.code, "WAITER");
    if (table.requestBillAt) onResolveCall(table.code, "BILL");
    if (table.callWaiterAt || table.requestBillAt) return;
    setShowPopover((v) => !v);
  }

  function onPointerUp(e: React.PointerEvent) {
    e.stopPropagation();
    if (!dragStartRef.current) return;
    const wasDrag = movedRef.current;
    dragStartRef.current = null;
    if (wasDrag) {
      onDragEnd(table.id, posRef.current.x, posRef.current.y);
    } else {
      handleTap();
    }
  }

  async function confirmRename() {
    const trimmed = nameDraft.trim();
    if (!trimmed) return;
    await renameTable(table.id, trimmed);
    onFinishRename(table.id, trimmed);
  }

  async function handleDelete() {
    const warn =
      table.orderStatus !== "LIVRE"
        ? "Essa mesa tem pedido em aberto. Remover mesmo assim? O QR code impresso deixará de funcionar."
        : "Remover esta mesa? O QR code impresso deixará de funcionar.";
    if (!confirm(warn)) return;
    await deleteTable(table.id);
    onDeleted(table.id);
  }

  async function handleSetShape(shape: "ROUND" | "SQUARE") {
    if (shape === table.shape) return;
    await updateTableShape(table.id, shape);
    onShapeChanged(table.id, shape);
  }

  function handleRelease() {
    if (!confirm("Liberar esta mesa? Isso limpa avisos pendentes e o carrinho não enviado.")) return;
    setShowPopover(false);
    onReleaseTable(table.id);
  }

  const hasCall = !!table.callWaiterAt || !!table.requestBillAt;
  const isPending = table.sessionStatus === "PENDENTE";
  const shapeClass = table.shape === "SQUARE" ? "rounded-xl" : "rounded-full";

  return (
    <div
      ref={markerRef}
      className="table-marker absolute flex -translate-x-1/2 -translate-y-1/2 touch-none select-none flex-col items-center"
      style={{ left: renderPos.x, top: renderPos.y }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
    >
      <div
        className={`flex h-16 w-16 cursor-grab items-center justify-center border-2 text-center text-xs font-medium shadow-sm active:cursor-grabbing ${shapeClass} ${
          isPending
            ? "animate-pulse border-sky-400 bg-sky-50 text-sky-800"
            : hasCall
              ? "border-amber-400 bg-amber-50 text-amber-800"
              : ORDER_STATUS_CLASS[table.orderStatus]
        }`}
      >
        {isEditing ? (
          <input
            autoFocus
            value={nameDraft}
            onChange={(e) => setNameDraft(e.target.value)}
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              if (e.key === "Enter") confirmRename();
            }}
            onBlur={confirmRename}
            className="w-14 rounded border px-1 py-0.5 text-center text-xs"
          />
        ) : (
          <span className="px-1 leading-tight">{table.label}</span>
        )}
      </div>

      <span
        className={`mt-1 text-[10px] font-medium ${isPending ? "text-sky-700" : ORDER_STATUS_LABEL_CLASS[table.orderStatus]}`}
      >
        {isPending ? "Pedindo acesso" : ORDER_STATUS_LABEL[table.orderStatus]}
      </span>

      {hasCall && (
        <span className="mt-0.5 rounded-full bg-amber-200 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
          {table.callWaiterAt ? "🔔" : ""} {table.requestBillAt ? "🧾" : ""}
        </span>
      )}

      {showPopover && (
        <div
          className="absolute top-20 z-20 w-48 rounded-xl border bg-white p-3 text-left shadow-lg"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={() => {
              setShowPopover(false);
              onStartRename(table.id);
            }}
            className="block w-full rounded-lg px-2 py-1.5 text-left text-sm hover:bg-neutral-100"
          >
            ✏️ Renomear
          </button>
          <div className="flex gap-1 px-2 py-1.5">
            <button
              onClick={() => handleSetShape("ROUND")}
              className={`flex-1 rounded-lg border py-1 text-xs ${table.shape === "ROUND" ? "border-neutral-900 bg-neutral-900 text-white" : "text-neutral-600"}`}
            >
              ⭕ Redonda
            </button>
            <button
              onClick={() => handleSetShape("SQUARE")}
              className={`flex-1 rounded-lg border py-1 text-xs ${table.shape === "SQUARE" ? "border-neutral-900 bg-neutral-900 text-white" : "text-neutral-600"}`}
            >
              ⬜ Quadrada
            </button>
          </div>
          <a
            href={`/admin/mesas-imprimir?tableId=${table.id}`}
            target="_blank"
            rel="noreferrer"
            className="block w-full rounded-lg px-2 py-1.5 text-left text-sm hover:bg-neutral-100"
          >
            🖨️ Imprimir QR code
          </a>
          {table.sessionStatus === "ABERTA" && (
            <button
              onClick={handleRelease}
              className="block w-full rounded-lg px-2 py-1.5 text-left text-sm text-sky-700 hover:bg-sky-50"
            >
              🔓 Liberar mesa
            </button>
          )}
          <button
            onClick={handleDelete}
            className="block w-full rounded-lg px-2 py-1.5 text-left text-sm text-red-600 hover:bg-red-50"
          >
            🗑️ Remover mesa
          </button>
          <button
            onClick={() => setShowPopover(false)}
            className="mt-1 block w-full rounded-lg px-2 py-1.5 text-left text-xs text-neutral-400 hover:bg-neutral-100"
          >
            Fechar
          </button>
        </div>
      )}
    </div>
  );
}
