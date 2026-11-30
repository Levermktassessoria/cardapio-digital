// Regras de negócio compartilhadas entre Dashboard, Pedidos e as telas de
// cozinha/balcão. Atraso é medido por PRATO, não pelo pedido inteiro —
// entrada, prato principal e sobremesa têm tempos de preparo diferentes.
// O relógio de um prato só começa quando a cozinha/balcão clica em
// "iniciar preparo" NESSE prato (não quando o cliente fez o pedido).

export type ItemTiming = {
  status: string;
  startedAt: Date | null;
  readyAt: Date | null;
  prepTimeMinutesSnapshot: number;
};

export function isItemLate(item: ItemTiming): boolean {
  // 0 min = sem controle de tempo (bebidas) — nunca conta atraso
  if (item.prepTimeMinutesSnapshot <= 0) return false;

  // ainda não começou a preparar — não conta atraso (a ideia é medir o
  // tempo de preparo, não o tempo de espera até a cozinha aceitar)
  if (!item.startedAt) return false;

  const thresholdMs = item.prepTimeMinutesSnapshot * 60 * 1000;
  if (item.readyAt) {
    return item.readyAt.getTime() - item.startedAt.getTime() > thresholdMs;
  }
  return Date.now() - item.startedAt.getTime() > thresholdMs;
}

// Um pedido "teve atraso" se pelo menos um dos pratos dele atrasou — usado
// nas visões por pedido (Pedidos, taxa de atraso do dashboard). A tela de
// cozinha/balcão usa isItemLate diretamente, prato a prato.
export function isOrderLate(order: { items: ItemTiming[] }): boolean {
  return order.items.some(isItemLate);
}

export function parseDateRangeParams(from?: string, to?: string) {
  const todayStr = new Date().toISOString().slice(0, 10);
  const fromStr = from || todayStr;
  const toStr = to || fromStr;
  const fromDate = new Date(`${fromStr}T00:00:00.000Z`);
  const toDate = new Date(`${toStr}T23:59:59.999Z`);
  return { fromStr, toStr, fromDate, toDate };
}
