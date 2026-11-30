// Regras de negócio compartilhadas entre Dashboard, Pedidos e as telas de
// cozinha/balcão: o que conta como "atrasado" (agora por prato, não um
// número fixo pra todo mundo) e como interpretar o período (?from=&to=).

export const DEFAULT_PREP_TIME_MINUTES = 15;

// O prazo de um pedido é o maior tempo de preparo entre os pratos dele —
// a cozinha só termina o pedido quando o prato mais demorado sai.
export function orderDeadlineMinutes(items: { prepTimeMinutesSnapshot: number }[]): number {
  if (items.length === 0) return DEFAULT_PREP_TIME_MINUTES;
  return Math.max(...items.map((i) => i.prepTimeMinutesSnapshot));
}

export function isOrderLate(order: {
  status: string;
  createdAt: Date;
  readyAt: Date | null;
  items: { prepTimeMinutesSnapshot: number }[];
}): boolean {
  const thresholdMs = orderDeadlineMinutes(order.items) * 60 * 1000;
  if (order.readyAt) {
    return order.readyAt.getTime() - order.createdAt.getTime() > thresholdMs;
  }
  if (order.status === "RECEIVED" || order.status === "PREPARING") {
    return Date.now() - order.createdAt.getTime() > thresholdMs;
  }
  return false;
}

export function parseDateRangeParams(from?: string, to?: string) {
  const todayStr = new Date().toISOString().slice(0, 10);
  const fromStr = from || todayStr;
  const toStr = to || fromStr;
  const fromDate = new Date(`${fromStr}T00:00:00.000Z`);
  const toDate = new Date(`${toStr}T23:59:59.999Z`);
  return { fromStr, toStr, fromDate, toDate };
}
