"use client";

import { useEffect, useState } from "react";

function formatDuration(ms: number) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

// Cronômetro do prato — começa a contar quando a cozinha/balcão/outro
// ambiente clica em "iniciar preparo" e nunca pausa, só para de verdade
// quando o prato fica pronto (readyAt fica fixo a partir daí). Fica vermelho
// assim que passa do tempo de preparo configurado pro prato.
export function ItemTimer({
  startedAt,
  readyAt,
  prepTimeMinutes,
}: {
  startedAt: Date;
  readyAt: Date | null;
  prepTimeMinutes: number;
}) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (readyAt) return;
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [readyAt]);

  const endMs = readyAt ? readyAt.getTime() : now;
  const elapsedMs = endMs - startedAt.getTime();
  const late = prepTimeMinutes > 0 && elapsedMs > prepTimeMinutes * 60 * 1000;

  return (
    <span
      className={`rounded-full px-3 py-1.5 font-mono text-sm font-semibold ${
        late ? "animate-pulse bg-red-600 text-white" : "bg-neutral-200 text-neutral-700"
      }`}
    >
      {formatDuration(elapsedMs)}
    </span>
  );
}
