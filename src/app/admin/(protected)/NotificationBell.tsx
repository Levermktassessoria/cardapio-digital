"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { approveTableSession } from "@/lib/actions/tables";
import { acceptRodizioOrder } from "@/lib/actions/rodizio-orders";

type TableActionType = "ACCESS" | "WAITER" | "BILL";
type ActionType = TableActionType | "TAKEAWAY_APPROVAL" | "RODIZIO_APPROVAL";

type TableAction = {
  key: string;
  type: TableActionType;
  tableId: string;
  tableCode: string;
  tableLabel: string;
};
type TakeawayAction = {
  key: string;
  type: "TAKEAWAY_APPROVAL";
  orderId: string;
  customerName: string;
};
type RodizioAction = {
  key: string;
  type: "RODIZIO_APPROVAL";
  orderId: string;
  tableId: string;
  tableLabel: string;
};
type PendingAction = TableAction | TakeawayAction | RodizioAction;

const ACTION_TITLE: Record<ActionType, string> = {
  ACCESS: "pedindo acesso pra pedir",
  WAITER: "chamando o funcionário",
  BILL: "pedindo a conta",
  TAKEAWAY_APPROVAL: "pedido de takeaway aguardando aprovação",
  RODIZIO_APPROVAL: "pediu rodízio, aguardando aprovação",
};

const ACTION_FILTER: Record<TableActionType | "RODIZIO_APPROVAL", string> = {
  ACCESS: "pedindo_acesso",
  WAITER: "chamando",
  BILL: "conta",
  RODIZIO_APPROVAL: "pedindo_rodizio",
};

function actionLabel(action: PendingAction): string {
  return action.type === "TAKEAWAY_APPROVAL" ? action.customerName : action.tableLabel;
}

type TableStatusRow = {
  id: string;
  code: string;
  label: string;
  callWaiterAt: string | null;
  requestBillAt: string | null;
  sessionStatus: "LIVRE" | "PENDENTE" | "ABERTA";
  sessionRequestedAt: string | null;
  pendingRodizioOrderId: string | null;
};

type TakeawayOrderRow = { id: string; customerName: string; createdAt: string };

// Monta a lista de ações pendentes a partir do mesmo payload que a planta
// de mesas já usa — cada entrada é identificada por mesa+tipo+timestamp,
// pra uma mesma mesa chamando de novo DEPOIS de já ter sido resolvida virar
// uma ocorrência nova (o timestamp muda) em vez de ser ignorada.
function buildPendingActions(tables: TableStatusRow[]): TableAction[] {
  const actions: TableAction[] = [];
  for (const t of tables) {
    if (t.sessionStatus === "PENDENTE" && t.sessionRequestedAt) {
      actions.push({ key: `${t.id}-ACCESS-${t.sessionRequestedAt}`, tableId: t.id, tableCode: t.code, tableLabel: t.label, type: "ACCESS" });
    }
    if (t.callWaiterAt) {
      actions.push({ key: `${t.id}-WAITER-${t.callWaiterAt}`, tableId: t.id, tableCode: t.code, tableLabel: t.label, type: "WAITER" });
    }
    if (t.requestBillAt) {
      actions.push({ key: `${t.id}-BILL-${t.requestBillAt}`, tableId: t.id, tableCode: t.code, tableLabel: t.label, type: "BILL" });
    }
  }
  return actions;
}

// Rodízio tem mesa de verdade (diferente do takeaway) — resolve inline
// igual ACCESS (ver resolveAction), sem precisar redirecionar pra lugar
// nenhum pra ter o contexto necessário.
function buildRodizioActions(tables: TableStatusRow[]): RodizioAction[] {
  return tables
    .filter((t) => t.pendingRodizioOrderId)
    .map((t) => ({
      key: `${t.id}-RODIZIO_APPROVAL-${t.pendingRodizioOrderId}`,
      type: "RODIZIO_APPROVAL" as const,
      orderId: t.pendingRodizioOrderId!,
      tableId: t.id,
      tableLabel: t.label,
    }));
}

// Mesmo critério de identidade da mesa: chave com timestamp, pra um pedido
// novo do mesmo cliente (telefone) depois de já ter sido tratado virar uma
// ocorrência nova.
function buildTakeawayActions(orders: TakeawayOrderRow[]): TakeawayAction[] {
  return orders.map((o) => ({
    key: `${o.id}-TAKEAWAY_APPROVAL-${o.createdAt}`,
    type: "TAKEAWAY_APPROVAL",
    orderId: o.id,
    customerName: o.customerName,
  }));
}

// Sino global — fica montado em toda página do admin (ver layout.tsx), com
// seu próprio polling independente do que a planta de mesas já faz (mesmo
// padrão de cada componente pollar o que precisa, como KdsBoard/MenuView já
// fazem). Badge/dropdown mostram TUDO que está pendente agora; toasts são
// uma lista separada, só pra avisos ainda não vistos — dispensar um toast
// (X) não resolve a ação, só tira ele da tela.
export function NotificationBell({ restaurantId }: { restaurantId: string }) {
  const router = useRouter();
  const [pendingActions, setPendingActions] = useState<PendingAction[]>([]);
  const [toasts, setToasts] = useState<PendingAction[]>([]);
  // Fila de popups centralizados — além do toast no canto (que já é
  // correto), um aviso novo também entra aqui, pra aparecer bem no meio da
  // tela e não passar sem atenção. Mostra um por vez (o mais antigo); ao
  // fechar ou resolver, passa pro próximo da fila, se houver.
  const [centerQueue, setCenterQueue] = useState<PendingAction[]>([]);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const seenKeysRef = useRef<Set<string>>(new Set());
  const requestIdRef = useRef(0);

  const poll = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    const [tablesRes, takeawayRes] = await Promise.all([
      fetch(`/api/tables/status?restaurantId=${restaurantId}`, { cache: "no-store" }),
      fetch(`/api/orders/pending-takeaway?restaurantId=${restaurantId}`, { cache: "no-store" }),
    ]);
    if (requestId !== requestIdRef.current) return; // resposta antiga, descarta

    const tablesData = tablesRes.ok ? (await tablesRes.json()).tables : [];
    const tableActions = buildPendingActions(tablesData);
    const rodizioActions = buildRodizioActions(tablesData);
    const takeawayActions = takeawayRes.ok ? buildTakeawayActions((await takeawayRes.json()).orders) : [];
    const built: PendingAction[] = [...tableActions, ...rodizioActions, ...takeawayActions];
    setPendingActions(built);

    const newOnes = built.filter((a) => !seenKeysRef.current.has(a.key));
    for (const a of newOnes) seenKeysRef.current.add(a.key);

    setToasts((prev) => [...prev.filter((t) => built.some((b) => b.key === t.key)), ...newOnes]);
    setCenterQueue((prev) => [...prev.filter((t) => built.some((b) => b.key === t.key)), ...newOnes]);
  }, [restaurantId]);

  useEffect(() => {
    poll();
    const interval = setInterval(poll, 5000);
    return () => clearInterval(interval);
  }, [poll]);

  // Pedido de takeaway não tem "resolver na hora" aqui — aceitar/recusar
  // precisa do contexto completo do pedido, que só existe em /admin/encomendas.
  // Esse botão não aparece pra esse tipo (ver render abaixo). Rodízio TEM
  // mesa de verdade — resolve inline igual ACCESS (chama o accept direto).
  async function resolveAction(action: PendingAction) {
    if (action.type === "TAKEAWAY_APPROVAL") return;
    // invalida qualquer poll já em voo — sem isso, um poll que começou um
    // instante antes do clique pode voltar com o estado antigo (escrita
    // ainda não commitada) e sobrescrever o otimista, fazendo o aviso
    // "reaparecer" até o próximo ciclo de 5s
    requestIdRef.current++;
    // otimista: tira da tela na hora
    setPendingActions((prev) => prev.filter((a) => a.key !== action.key));
    setToasts((prev) => prev.filter((a) => a.key !== action.key));
    setCenterQueue((prev) => prev.filter((a) => a.key !== action.key));
    if (action.type === "ACCESS") {
      await approveTableSession(action.tableId);
    } else if (action.type === "RODIZIO_APPROVAL") {
      await acceptRodizioOrder(action.orderId);
    } else {
      await fetch(`/api/tables/${action.tableCode}/call/resolve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: action.type }),
      });
    }
    poll(); // confirma a verdade na hora, sem esperar o próximo ciclo
  }

  function handleActionClick(action: PendingAction) {
    setDropdownOpen(false);
    setToasts((prev) => prev.filter((a) => a.key !== action.key));
    setCenterQueue((prev) => prev.filter((a) => a.key !== action.key));
    if (action.type === "TAKEAWAY_APPROVAL") {
      router.push("/admin/encomendas");
    } else {
      router.push(`/admin/mesas?filtro=${ACTION_FILTER[action.type]}`);
    }
  }

  function dismissCenter(action: PendingAction) {
    // só tira o popup central da tela — a ação continua pendente (sino e
    // planta de mesas ainda mostram), igual o X do toast do canto
    setCenterQueue((prev) => prev.filter((a) => a.key !== action.key));
  }

  return (
    <div className="relative">
      <button
        onClick={() => setDropdownOpen((v) => !v)}
        className="touch-manipulation relative flex h-8 w-8 items-center justify-center rounded-full border text-sm hover:bg-neutral-50"
        aria-label="Notificações"
      >
        🔔
        {pendingActions.length > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-semibold text-white">
            {pendingActions.length}
          </span>
        )}
      </button>

      {dropdownOpen && (
        <div
          className="absolute right-0 top-10 z-30 w-72 rounded-xl border bg-white p-2 shadow-lg"
          onMouseLeave={() => setDropdownOpen(false)}
        >
          {pendingActions.length === 0 ? (
            <p className="p-3 text-sm text-neutral-400">Nenhum aviso pendente.</p>
          ) : (
            pendingActions.map((a) => (
              <div key={a.key} className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 hover:bg-neutral-50">
                <button onClick={() => handleActionClick(a)} className="touch-manipulation flex-1 text-left text-sm">
                  <span className="font-medium">{actionLabel(a)}</span>{" "}
                  <span className="text-neutral-500">{ACTION_TITLE[a.type]}</span>
                </button>
                {a.type !== "TAKEAWAY_APPROVAL" && (
                  <button
                    onClick={() => resolveAction(a)}
                    className="touch-manipulation font-semibold text-green-600 hover:text-green-700"
                    aria-label="Resolver"
                  >
                    ✓
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}

      <div className="fixed bottom-4 right-4 z-40 flex w-80 flex-col gap-2">
        {toasts.map((t) => (
          <div key={t.key} className="flex items-start gap-2 rounded-xl border bg-white p-3 shadow-lg">
            <button onClick={() => handleActionClick(t)} className="touch-manipulation flex-1 text-left text-sm">
              <span className="font-medium">{actionLabel(t)}</span>{" "}
              <span className="text-neutral-500">{ACTION_TITLE[t.type]}</span>
            </button>
            {t.type !== "TAKEAWAY_APPROVAL" && (
              <button
                onClick={() => resolveAction(t)}
                className="touch-manipulation font-semibold text-green-600 hover:text-green-700"
                aria-label="Resolver"
              >
                ✓
              </button>
            )}
            <button
              onClick={() => setToasts((prev) => prev.filter((x) => x.key !== t.key))}
              className="touch-manipulation text-neutral-400 hover:text-neutral-600"
              aria-label="Fechar"
            >
              ✕
            </button>
          </div>
        ))}
      </div>

      {centerQueue[0] && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 text-center shadow-2xl">
            <p className="text-3xl">🔔</p>
            <p className="mt-2 text-base">
              <span className="font-semibold">{actionLabel(centerQueue[0])}</span>{" "}
              <span className="text-neutral-600">{ACTION_TITLE[centerQueue[0].type]}</span>
            </p>
            {centerQueue.length > 1 && (
              <p className="mt-1 text-xs text-neutral-400">+{centerQueue.length - 1} outro(s) aviso(s) pendente(s)</p>
            )}
            <div className="mt-4 flex gap-2">
              <button
                onClick={() => handleActionClick(centerQueue[0])}
                className="touch-manipulation flex-1 rounded-lg bg-neutral-900 px-3 py-2 text-sm font-medium text-white hover:bg-neutral-800"
              >
                {centerQueue[0].type === "TAKEAWAY_APPROVAL" ? "Ver pedido" : "Resolver agora"}
              </button>
              <button
                onClick={() => dismissCenter(centerQueue[0])}
                className="touch-manipulation rounded-lg border px-3 py-2 text-sm text-neutral-500 hover:bg-neutral-50"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
