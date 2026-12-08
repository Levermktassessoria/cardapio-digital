"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { approveTableSession } from "@/lib/actions/tables";

type ActionType = "ACCESS" | "WAITER" | "BILL";

type PendingAction = {
  key: string;
  tableId: string;
  tableCode: string;
  tableLabel: string;
  type: ActionType;
};

const ACTION_TITLE: Record<ActionType, string> = {
  ACCESS: "pedindo acesso pra pedir",
  WAITER: "chamando o funcionário",
  BILL: "pedindo a conta",
};

const ACTION_FILTER: Record<ActionType, string> = {
  ACCESS: "pedindo_acesso",
  WAITER: "chamando",
  BILL: "conta",
};

type TableStatusRow = {
  id: string;
  code: string;
  label: string;
  callWaiterAt: string | null;
  requestBillAt: string | null;
  sessionStatus: "LIVRE" | "PENDENTE" | "ABERTA";
  sessionRequestedAt: string | null;
};

// Monta a lista de ações pendentes a partir do mesmo payload que a planta
// de mesas já usa — cada entrada é identificada por mesa+tipo+timestamp,
// pra uma mesma mesa chamando de novo DEPOIS de já ter sido resolvida virar
// uma ocorrência nova (o timestamp muda) em vez de ser ignorada.
function buildPendingActions(tables: TableStatusRow[]): PendingAction[] {
  const actions: PendingAction[] = [];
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
    const res = await fetch(`/api/tables/status?restaurantId=${restaurantId}`, { cache: "no-store" });
    if (!res.ok) return;
    const data = await res.json();
    if (requestId !== requestIdRef.current) return; // resposta antiga, descarta

    const built = buildPendingActions(data.tables);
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

  async function resolveAction(action: PendingAction) {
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
    } else {
      await fetch(`/api/tables/${action.tableCode}/call/resolve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: action.type }),
      });
    }
    poll(); // confirma a verdade na hora, sem esperar o próximo ciclo
  }

  function goToTable(action: PendingAction) {
    setDropdownOpen(false);
    setToasts((prev) => prev.filter((a) => a.key !== action.key));
    setCenterQueue((prev) => prev.filter((a) => a.key !== action.key));
    router.push(`/admin/mesas?filtro=${ACTION_FILTER[action.type]}`);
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
                <button onClick={() => goToTable(a)} className="touch-manipulation flex-1 text-left text-sm">
                  <span className="font-medium">{a.tableLabel}</span>{" "}
                  <span className="text-neutral-500">{ACTION_TITLE[a.type]}</span>
                </button>
                <button
                  onClick={() => resolveAction(a)}
                  className="touch-manipulation font-semibold text-green-600 hover:text-green-700"
                  aria-label="Resolver"
                >
                  ✓
                </button>
              </div>
            ))
          )}
        </div>
      )}

      <div className="fixed bottom-4 right-4 z-40 flex w-80 flex-col gap-2">
        {toasts.map((t) => (
          <div key={t.key} className="flex items-start gap-2 rounded-xl border bg-white p-3 shadow-lg">
            <button onClick={() => goToTable(t)} className="touch-manipulation flex-1 text-left text-sm">
              <span className="font-medium">{t.tableLabel}</span>{" "}
              <span className="text-neutral-500">{ACTION_TITLE[t.type]}</span>
            </button>
            <button
              onClick={() => resolveAction(t)}
              className="touch-manipulation font-semibold text-green-600 hover:text-green-700"
              aria-label="Resolver"
            >
              ✓
            </button>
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
              <span className="font-semibold">{centerQueue[0].tableLabel}</span>{" "}
              <span className="text-neutral-600">{ACTION_TITLE[centerQueue[0].type]}</span>
            </p>
            {centerQueue.length > 1 && (
              <p className="mt-1 text-xs text-neutral-400">+{centerQueue.length - 1} outro(s) aviso(s) pendente(s)</p>
            )}
            <div className="mt-4 flex gap-2">
              <button
                onClick={() => goToTable(centerQueue[0])}
                className="touch-manipulation flex-1 rounded-lg bg-neutral-900 px-3 py-2 text-sm font-medium text-white hover:bg-neutral-800"
              >
                Resolver agora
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
