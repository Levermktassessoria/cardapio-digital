"use client";

import { useEffect, useRef, useState } from "react";
import { useControls } from "react-zoom-pan-pinch";
import { renameTable } from "@/lib/actions/tables";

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
  pendingRodizioOrderId: string | null;
};

export const ORDER_STATUS_LABEL: Record<TableMarkerView["orderStatus"], string> = {
  LIVRE: "Livre",
  A_PEDIR: "A pedir",
  OCUPADA: "Ocupada",
};

// Cada status tem o par claro/escuro explícito (dark:) — um fundo pastel
// fixo (ex. bg-green-50) fica claro demais em cima do fundo escuro do
// resto do admin, então cada cor de status precisa da sua própria versão
// escura, não só herdar um token genérico.
export const ORDER_STATUS_CLASS: Record<TableMarkerView["orderStatus"], string> = {
  LIVRE: "border-green-300 bg-green-50 text-green-700 dark:border-green-700 dark:bg-green-950 dark:text-green-300",
  A_PEDIR:
    "border-orange-300 bg-orange-50 text-orange-700 dark:border-orange-700 dark:bg-orange-950 dark:text-orange-300",
  OCUPADA: "border-red-300 bg-red-50 text-red-700 dark:border-red-700 dark:bg-red-950 dark:text-red-300",
};

const ORDER_STATUS_LABEL_CLASS: Record<TableMarkerView["orderStatus"], string> = {
  LIVRE: "text-green-700 dark:text-green-300",
  A_PEDIR: "text-orange-700 dark:text-orange-300",
  OCUPADA: "text-red-700 dark:text-red-300",
};

export type TableVisualState = {
  label: string;
  cardClass: string;
  textClass: string;
  pulse: boolean;
};

// Estado visual único — usado tanto pelo marcador do quadro quanto pelo
// card da lista, pra garantir que a cor "acompanha" a mesa igual nos dois
// lugares. Mesma prioridade de sempre: pedindo acesso (pisca, azul) > tem
// chamada pendente (âmbar) > status do pedido (verde/laranja/vermelho).
export function tableVisualState(
  table: Pick<
    TableMarkerView,
    "sessionStatus" | "callWaiterAt" | "requestBillAt" | "orderStatus" | "pendingRodizioOrderId"
  >
): TableVisualState {
  if (table.sessionStatus === "PENDENTE") {
    return {
      label: "Pedindo acesso",
      cardClass: "border-sky-400 bg-sky-50 text-sky-800 dark:border-sky-700 dark:bg-sky-950 dark:text-sky-300",
      textClass: "text-sky-700 dark:text-sky-300",
      pulse: true,
    };
  }
  if (table.pendingRodizioOrderId) {
    return {
      label: "Rodízio aguardando",
      cardClass:
        "border-purple-400 bg-purple-50 text-purple-800 dark:border-purple-700 dark:bg-purple-950 dark:text-purple-300",
      textClass: "text-purple-700 dark:text-purple-300",
      pulse: true,
    };
  }
  if (table.callWaiterAt || table.requestBillAt) {
    const label =
      table.callWaiterAt && table.requestBillAt
        ? "Chamando + conta"
        : table.callWaiterAt
          ? "Chamando"
          : "Pedindo conta";
    return {
      label,
      cardClass: "border-amber-400 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-300",
      textClass: "text-amber-800 dark:text-amber-300",
      pulse: false,
    };
  }
  return {
    label: ORDER_STATUS_LABEL[table.orderStatus],
    cardClass: ORDER_STATUS_CLASS[table.orderStatus],
    textClass: ORDER_STATUS_LABEL_CLASS[table.orderStatus],
    pulse: false,
  };
}

// Limiar de movimento antes de considerar "arrastando" em vez de "toque" —
// sem isso, um toque simples pra abrir o card de detalhes já mexe a mesa
// um pouco, e um arrasto de verdade às vezes também dispara o clique ao
// soltar. Mesmo espírito do handleTap do KdsBoard.tsx (toque vs. duplo
// toque), aqui é toque vs. arrasto.
const DRAG_THRESHOLD = 5;

export function TableMarker({
  table,
  onDragEnd,
  isEditing,
  onFinishRename,
  onApproveSession,
  onResolveCall,
  onOpenDetails,
}: {
  table: TableMarkerView;
  onDragEnd: (tableId: string, posX: number, posY: number) => void;
  isEditing: boolean;
  onFinishRename: (tableId: string, label: string) => void;
  onApproveSession: (tableId: string) => void;
  onResolveCall: (tableCode: string, type: "WAITER" | "BILL") => void;
  onOpenDetails: (tableId: string) => void;
}) {
  const { clientToContent } = useControls();
  const posRef = useRef({ x: table.posX, y: table.posY });
  const [renderPos, setRenderPos] = useState(posRef.current);
  const dragStartRef = useRef<{ startContentX: number; startContentY: number; startX: number; startY: number } | null>(
    null
  );
  const movedRef = useRef(false);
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
    // aqui impede até o clique simples (abrir o card) de funcionar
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
  // (pisca) → aprova na hora, sem card de confirmar; 2) mesa chamando o
  // empregado/pedindo a conta → resolve o aviso; 3) nada pendente → abre o
  // card de detalhes (renomear/forma/apagar/liberar/imprimir).
  function handleTap() {
    if (table.sessionStatus === "PENDENTE") {
      onApproveSession(table.id);
      return;
    }
    if (table.callWaiterAt) onResolveCall(table.code, "WAITER");
    if (table.requestBillAt) onResolveCall(table.code, "BILL");
    if (table.callWaiterAt || table.requestBillAt) return;
    onOpenDetails(table.id);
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

  const hasCall = !!table.callWaiterAt || !!table.requestBillAt;
  const shapeClass = table.shape === "SQUARE" ? "rounded-xl" : "rounded-full";
  const visual = tableVisualState(table);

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
        className={`flex h-16 w-16 cursor-grab items-center justify-center border-2 text-center text-xs font-medium shadow-sm active:cursor-grabbing ${shapeClass} ${visual.cardClass} ${
          visual.pulse ? "animate-pulse" : ""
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
            className="w-14 rounded border border-border-input bg-surface px-1 py-0.5 text-center text-xs text-text"
          />
        ) : (
          <span className="px-1 leading-tight">{table.label}</span>
        )}
      </div>

      <span className={`mt-1 text-[10px] font-medium ${visual.textClass}`}>{visual.label}</span>

      {hasCall && (
        <span className="mt-0.5 rounded-full bg-amber-200 px-1.5 py-0.5 text-[10px] font-medium text-amber-800 dark:bg-amber-900 dark:text-amber-200">
          {table.callWaiterAt ? "🔔" : ""} {table.requestBillAt ? "🧾" : ""}
        </span>
      )}
    </div>
  );
}
