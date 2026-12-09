"use client";

import { useEffect, useState } from "react";

// A maioria dos formulários do admin chama as server actions direto (await
// ação(...)) sem try/catch — funcionava até hoje porque essas ações quase
// nunca lançavam erro pra uma sessão autenticada. Agora que ações podem
// recusar por permissão de cargo (requireFeatureAction), esse erro virava
// uma rejeição de promise sem nenhum feedback visual. Em vez de mexer em
// cada formulário, pega globalmente só os erros de permissão/conta
// desativada (mensagens conhecidas) e mostra num aviso — outros erros
// continuam exatamente como antes (sem alterar o comportamento existente).
const KNOWN_MESSAGES = ["Você não tem permissão pra essa ação.", "Essa conta foi desativada."];

export function PermissionErrorToast() {
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    function handleRejection(event: PromiseRejectionEvent) {
      const reasonMessage = event.reason?.message;
      if (typeof reasonMessage === "string" && KNOWN_MESSAGES.includes(reasonMessage)) {
        event.preventDefault();
        setMessage(reasonMessage);
      }
    }
    window.addEventListener("unhandledrejection", handleRejection);
    return () => window.removeEventListener("unhandledrejection", handleRejection);
  }, []);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(null), 5000);
    return () => clearTimeout(timer);
  }, [message]);

  if (!message) return null;

  return (
    <div className="fixed bottom-4 left-1/2 z-[60] w-full max-w-sm -translate-x-1/2 px-4">
      <div className="flex items-start justify-between gap-3 rounded-xl bg-neutral-900 px-4 py-3 text-sm text-white shadow-xl">
        <p>{message}</p>
        <button onClick={() => setMessage(null)} className="touch-manipulation shrink-0 text-neutral-400 hover:text-white">
          ✕
        </button>
      </div>
    </div>
  );
}
