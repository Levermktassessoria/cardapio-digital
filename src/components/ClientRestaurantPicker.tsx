"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { listClientsForPicker } from "@/lib/actions/super-admin";

type ClientOption = { id: string; name: string; restaurants: { id: string; name: string }[] };

export function ClientRestaurantPicker({ currentRestaurantName }: { currentRestaurantName: string | null }) {
  const { update } = useSession();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [clients, setClients] = useState<ClientOption[] | null>(null);
  const [expandedClientId, setExpandedClientId] = useState<string | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open && clients === null) {
      listClientsForPicker().then(setClients);
    }
  }, [open, clients]);

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  function select(restaurantId: string | null) {
    setOpen(false);
    setQuery("");
    setExpandedClientId(null);
    startTransition(async () => {
      await update({ action: "switch_restaurant", restaurantId });
      router.refresh();
    });
  }

  const filtered = (clients ?? []).filter((c) => c.name.toLowerCase().includes(query.toLowerCase()));

  return (
    <div ref={boxRef} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        disabled={pending}
        className="flex items-center gap-1.5 rounded-full border border-border-input bg-surface px-3 py-1.5 text-sm text-text hover:bg-bg disabled:opacity-60"
      >
        🔍 {currentRestaurantName ?? "Todos os clientes"}
        <span className="text-text-muted">▾</span>
      </button>

      {open && (
        <div className="absolute left-0 top-full z-20 mt-1 w-72 rounded-xl border border-border bg-surface p-2 shadow-pop">
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar cliente..."
            className="mb-2 w-full rounded-full border border-border-input bg-surface px-3 py-1.5 text-sm text-text focus:outline-none focus:ring-2 focus:ring-accent-end"
          />
          <button
            onClick={() => select(null)}
            className="mb-1 block w-full rounded-lg px-2 py-1.5 text-left text-sm font-medium text-text hover:bg-bg"
          >
            Todos os clientes
          </button>
          <div className="max-h-72 overflow-y-auto">
            {clients === null && <p className="px-2 py-1.5 text-xs text-text-muted">Carregando...</p>}
            {clients !== null && filtered.length === 0 && (
              <p className="px-2 py-1.5 text-xs text-text-muted">Nenhum cliente encontrado.</p>
            )}
            {filtered.map((client) => {
              const hasMultiple = client.restaurants.length > 1;
              const expanded = expandedClientId === client.id;
              return (
                <div key={client.id}>
                  <button
                    onClick={() =>
                      hasMultiple
                        ? setExpandedClientId(expanded ? null : client.id)
                        : select(client.restaurants[0]?.id ?? null)
                    }
                    className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-sm text-text hover:bg-bg"
                  >
                    <span>{client.name}</span>
                    {hasMultiple && <span className="text-xs text-text-muted">{expanded ? "▴" : "▸"}</span>}
                  </button>
                  {hasMultiple && expanded && (
                    <div className="ml-3 border-l border-border pl-2">
                      {client.restaurants.map((r) => (
                        <button
                          key={r.id}
                          onClick={() => select(r.id)}
                          className="block w-full rounded-lg px-2 py-1.5 text-left text-xs text-text-muted hover:bg-bg"
                        >
                          {r.name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
