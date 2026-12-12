"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { TransformWrapper, TransformComponent, useControls } from "react-zoom-pan-pinch";
import {
  createTable,
  updateTablePosition,
  approveTableSession,
  declineTableSession,
  releaseTable,
} from "@/lib/actions/tables";
import { acceptRodizioOrder, declineRodizioOrder } from "@/lib/actions/rodizio-orders";
import { FloorAreaTabs, type FloorAreaView } from "./FloorAreaTabs";
import { TableMarker } from "./TableMarker";
import { TableListPanel } from "./TableListPanel";
import { TableDetailModal } from "./TableDetailModal";
import { Button } from "@/components/ui/Button";

const CANVAS_WIDTH = 2400;
const CANVAS_HEIGHT = 1600;

export type TableRow = {
  id: string;
  code: string;
  label: string;
  floorAreaId: string | null;
  posX: number | null;
  posY: number | null;
  shape: "ROUND" | "SQUARE";
  callWaiterAt: string | null;
  requestBillAt: string | null;
  sessionStatus: "LIVRE" | "PENDENTE" | "ABERTA";
  orderStatus: "LIVRE" | "A_PEDIR" | "OCUPADA";
  pendingRodizioOrderId: string | null;
};

// Posição padrão em cascata dentro de uma área — mesma lógica usada tanto
// pra "colocar" uma mesa sem posição quanto pra uma mesa criada pela lista,
// pra nunca ficar "sem posição" (sempre aparece no quadro na hora).
function cascadePosition(index: number) {
  return { posX: 120 + (index % 5) * 160, posY: 120 + Math.floor(index / 5) * 160 };
}

function CanvasToolbar({
  wrapperRef,
  onCreateTable,
}: {
  wrapperRef: React.RefObject<HTMLDivElement>;
  onCreateTable: (posX: number, posY: number) => void;
}) {
  const { zoomIn, zoomOut, clientToContent, resetTransform } = useControls();

  function handleNewTable() {
    const rect = wrapperRef.current?.getBoundingClientRect();
    const centerX = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
    const centerY = rect ? rect.top + rect.height / 2 : window.innerHeight / 2;
    const pt = clientToContent(centerX, centerY);
    onCreateTable(pt.x, pt.y);
  }

  return (
    <div className="mb-2 flex flex-wrap items-center gap-2">
      <Button size="sm" onClick={handleNewTable}>
        + Nova mesa
      </Button>
      <div className="ml-auto flex items-center gap-1">
        <button onClick={() => zoomOut()} className="rounded-lg border border-border bg-surface px-2.5 py-1 text-sm text-text">
          −
        </button>
        <button
          onClick={() => resetTransform()}
          className="rounded-lg border border-border bg-surface px-2.5 py-1 text-xs text-text-muted"
        >
          100%
        </button>
        <button onClick={() => zoomIn()} className="rounded-lg border border-border bg-surface px-2.5 py-1 text-sm text-text">
          +
        </button>
      </div>
    </div>
  );
}

export function FloorPlanCanvas({
  restaurantId,
  initialAreas,
  initialTables,
  initialFilter,
}: {
  restaurantId: string;
  initialAreas: FloorAreaView[];
  initialTables: TableRow[];
  initialFilter?: string;
}) {
  const [areas, setAreas] = useState<FloorAreaView[]>(initialAreas);
  const [activeAreaId, setActiveAreaId] = useState<string | null>(initialAreas[0]?.id ?? null);
  const [tables, setTables] = useState<TableRow[]>(initialTables);
  const [editingTableId, setEditingTableId] = useState<string | null>(null);
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const statusRequestIdRef = useRef(0);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const loadStatus = useCallback(async () => {
    const requestId = ++statusRequestIdRef.current;
    const res = await fetch(`/api/tables/status?restaurantId=${restaurantId}`, { cache: "no-store" });
    if (!res.ok) return;
    const data = await res.json();
    if (requestId !== statusRequestIdRef.current) return; // resposta antiga, descarta
    setTables(data.tables);
  }, [restaurantId]);

  useEffect(() => {
    const interval = setInterval(loadStatus, 4000);
    return () => clearInterval(interval);
  }, [loadStatus]);

  // Invalida qualquer polling já em andamento (chamado ANTES de toda
  // atualização otimista) — sem isso, um poll que começou um instante antes
  // do clique podia terminar depois, trazer o estado antigo do banco (ainda
  // sem a escrita) e sobrescrever a atualização otimista, fazendo a mesa
  // "voltar atrás" até o próximo ciclo de 4s (exatamente o delay reclamado).
  function invalidateInFlightPoll() {
    statusRequestIdRef.current++;
  }

  async function handleCreateTable(posX: number, posY: number) {
    invalidateInFlightPoll();
    const table = await createTable("Nova mesa", { floorAreaId: activeAreaId ?? undefined, posX, posY });
    setTables((prev) => [
      ...prev,
      {
        id: table.id,
        code: table.code,
        label: table.label,
        floorAreaId: table.floorAreaId,
        posX: table.posX ?? posX,
        posY: table.posY ?? posY,
        shape: (table.shape as "ROUND" | "SQUARE") ?? "ROUND",
        callWaiterAt: null,
        requestBillAt: null,
        sessionStatus: (table.sessionStatus as "LIVRE" | "PENDENTE" | "ABERTA") ?? "LIVRE",
        orderStatus: "LIVRE",
        pendingRodizioOrderId: null,
      },
    ]);
    setEditingTableId(table.id);
    loadStatus();
  }

  async function handleCreateTableFromList(label: string, floorAreaId: string | null, shape: "ROUND" | "SQUARE") {
    invalidateInFlightPoll();
    const areaTables = tables.filter((t) => t.floorAreaId === floorAreaId);
    const { posX, posY } = cascadePosition(areaTables.length);
    const table = await createTable(label, { floorAreaId: floorAreaId ?? undefined, posX, posY, shape });
    setTables((prev) => [
      ...prev,
      {
        id: table.id,
        code: table.code,
        label: table.label,
        floorAreaId: table.floorAreaId,
        posX: table.posX ?? posX,
        posY: table.posY ?? posY,
        shape: (table.shape as "ROUND" | "SQUARE") ?? shape,
        callWaiterAt: null,
        requestBillAt: null,
        sessionStatus: (table.sessionStatus as "LIVRE" | "PENDENTE" | "ABERTA") ?? "LIVRE",
        orderStatus: "LIVRE",
        pendingRodizioOrderId: null,
      },
    ]);
    if (floorAreaId) setActiveAreaId(floorAreaId);
    loadStatus();
  }

  async function handlePlaceUnpositioned(tableId: string, areaId: string, index: number) {
    invalidateInFlightPoll();
    const { posX, posY } = cascadePosition(index);
    const result = await updateTablePosition(tableId, areaId, posX, posY);
    if (result.ok) {
      setTables((prev) => prev.map((t) => (t.id === tableId ? { ...t, floorAreaId: areaId, posX, posY } : t)));
      setActiveAreaId(areaId);
    }
    loadStatus();
  }

  async function handleDragEnd(tableId: string, posX: number, posY: number) {
    invalidateInFlightPoll();
    setTables((prev) => prev.map((t) => (t.id === tableId ? { ...t, posX, posY } : t)));
    await updateTablePosition(tableId, activeAreaId, posX, posY);
    loadStatus();
  }

  async function handleApproveSession(tableId: string) {
    // invalida qualquer poll em voo ANTES do otimista — evita a mesa
    // "voltar" pro estado antigo até o próximo ciclo de 4s
    invalidateInFlightPoll();
    setTables((prev) => prev.map((t) => (t.id === tableId ? { ...t, sessionStatus: "ABERTA" } : t)));
    await approveTableSession(tableId);
    loadStatus(); // confirma a verdade na hora, sem esperar o próximo ciclo
  }

  async function handleDeclineSession(tableId: string) {
    invalidateInFlightPoll();
    setTables((prev) =>
      prev.map((t) => (t.id === tableId ? { ...t, sessionStatus: "LIVRE" } : t))
    );
    await declineTableSession(tableId);
    loadStatus();
  }

  async function handleAcceptRodizio(orderId: string, tableId: string) {
    invalidateInFlightPoll();
    const result = await acceptRodizioOrder(orderId);
    if (result.ok) {
      setTables((prev) => prev.map((t) => (t.id === tableId ? { ...t, pendingRodizioOrderId: null } : t)));
    }
    loadStatus();
    return result;
  }

  async function handleDeclineRodizio(orderId: string, tableId: string) {
    invalidateInFlightPoll();
    const result = await declineRodizioOrder(orderId);
    if (result.ok) {
      setTables((prev) => prev.map((t) => (t.id === tableId ? { ...t, pendingRodizioOrderId: null } : t)));
    }
    loadStatus();
    return result;
  }

  async function handleResolveCall(tableCode: string, type: "WAITER" | "BILL") {
    invalidateInFlightPoll();
    setTables((prev) =>
      prev.map((t) =>
        t.code === tableCode
          ? { ...t, ...(type === "WAITER" ? { callWaiterAt: null } : { requestBillAt: null }) }
          : t
      )
    );
    await fetch(`/api/tables/${tableCode}/call/resolve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type }),
    });
    loadStatus();
  }

  async function handleReleaseTable(tableId: string): Promise<{ ok: boolean; error?: string }> {
    invalidateInFlightPoll();
    const result = await releaseTable(tableId);
    if (!result.ok) return result;
    setTables((prev) =>
      prev.map((t) =>
        t.id === tableId
          ? { ...t, sessionStatus: "LIVRE", callWaiterAt: null, requestBillAt: null }
          : t
      )
    );
    loadStatus();
    return result;
  }

  const unpositioned = tables.filter((t) => t.floorAreaId === null || t.posX === null || t.posY === null);
  const tablesInActiveArea = tables.filter(
    (t): t is TableRow & { posX: number; posY: number } =>
      t.floorAreaId === activeAreaId && t.posX !== null && t.posY !== null
  );
  const selectedTable = tables.find((t) => t.id === selectedTableId) ?? null;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 md:flex-row">
        <div className="md:w-1/2">
          <TableListPanel
            tables={tables}
            areas={areas}
            initialFilter={initialFilter}
            onSelectTable={setSelectedTableId}
            onCreateTable={handleCreateTableFromList}
          />
        </div>

        <div className="md:w-1/2">
          <FloorAreaTabs
            areas={areas}
            activeAreaId={activeAreaId}
            onSelect={setActiveAreaId}
            onAreaCreated={(area) => {
              setAreas((prev) => [...prev, area]);
              setActiveAreaId(area.id);
            }}
          />
          <div className="mt-3">
          {activeAreaId === null ? (
            <div className="rounded-xl border border-border bg-surface p-4">
              <p className="mb-3 text-sm text-text-muted">
                Mesas sem posição ainda — escolha uma área pra colocar cada uma no mapa.
              </p>
              {unpositioned.length === 0 && (
                <p className="text-sm text-text-muted">Nenhuma mesa sem área no momento.</p>
              )}
              <div className="space-y-2">
                {unpositioned.map((t) => (
                  <div
                    key={t.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-2.5"
                  >
                    <span className="text-sm font-medium text-text">{t.label}</span>
                    {areas.length === 0 ? (
                      <span className="text-xs text-text-muted">Crie uma área primeiro</span>
                    ) : (
                      <div className="flex flex-wrap gap-1">
                        {areas.map((area) => (
                          <button
                            key={area.id}
                            onClick={() => handlePlaceUnpositioned(t.id, area.id, unpositioned.indexOf(t))}
                            className="rounded-full border border-border px-2.5 py-1 text-xs text-text-muted hover:bg-bg"
                          >
                            + {area.name}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div ref={wrapperRef} className="relative h-[600px] overflow-hidden rounded-xl border border-border bg-bg">
              <TransformWrapper
                minScale={0.3}
                maxScale={3}
                initialScale={1}
                limitToBounds={false}
                panning={{ excluded: ["table-marker"] }}
                doubleClick={{ disabled: true }}
              >
                <div className="absolute left-2 top-2 z-10">
                  <CanvasToolbar wrapperRef={wrapperRef} onCreateTable={handleCreateTable} />
                </div>
                <TransformComponent wrapperStyle={{ width: "100%", height: "100%" }}>
                  <div
                    className="relative"
                    style={{
                      width: CANVAS_WIDTH,
                      height: CANVAS_HEIGHT,
                      backgroundImage: "radial-gradient(circle, var(--color-border) 1px, transparent 1px)",
                      backgroundSize: "24px 24px",
                    }}
                  >
                    {tablesInActiveArea.map((t) => (
                      <TableMarker
                        key={t.id}
                        table={t}
                        onDragEnd={handleDragEnd}
                        isEditing={editingTableId === t.id}
                        onFinishRename={(tableId, label) => {
                          setTables((prev) => prev.map((x) => (x.id === tableId ? { ...x, label } : x)));
                          setEditingTableId(null);
                        }}
                        onApproveSession={handleApproveSession}
                        onResolveCall={handleResolveCall}
                        onOpenDetails={setSelectedTableId}
                      />
                    ))}
                  </div>
                </TransformComponent>
              </TransformWrapper>
            </div>
          )}
          </div>
        </div>
      </div>

      <TableDetailModal
        table={selectedTable}
        onClose={() => setSelectedTableId(null)}
        onStartRename={(tableId) => {
          const t = tables.find((x) => x.id === tableId);
          setSelectedTableId(null);
          // troca pra área da mesa — a edição inline só acontece dentro do
          // marcador dela no quadro, que só existe quando a área ativa é a
          // mesma (senão o input nunca apareceria em lugar nenhum)
          if (t?.floorAreaId && t.posX !== null && t.posY !== null) {
            setActiveAreaId(t.floorAreaId);
          }
          setEditingTableId(tableId);
        }}
        onDeleted={(tableId) => setTables((prev) => prev.filter((x) => x.id !== tableId))}
        onShapeChanged={(tableId, shape) =>
          setTables((prev) => prev.map((x) => (x.id === tableId ? { ...x, shape } : x)))
        }
        onApproveSession={handleApproveSession}
        onDeclineSession={handleDeclineSession}
        onResolveCall={handleResolveCall}
        onReleaseTable={handleReleaseTable}
        onAcceptRodizio={handleAcceptRodizio}
        onDeclineRodizio={handleDeclineRodizio}
      />
    </div>
  );
}
