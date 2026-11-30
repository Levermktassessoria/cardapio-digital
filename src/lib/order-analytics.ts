// Regras de negócio compartilhadas entre Dashboard e Pedidos: o que conta
// como "atrasado", e como interpretar o período (?from=&to=) vindo da URL.

export const LATE_THRESHOLD_MINUTES = 20;

export function isOrderLate(order: { status: string; createdAt: Date; readyAt: Date | null }): boolean {
  const thresholdMs = LATE_THRESHOLD_MINUTES * 60 * 1000;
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
