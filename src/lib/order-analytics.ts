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

// Rótulo "onde/quem" de um pedido — mesa, ou TAKEAWAY com o nome do
// cliente quando não tem mesa (takeaway). Usado em toda tela que mistura
// pedido de mesa com pedido de takeaway (Cozinha/Balcão, Pedidos), pra
// deixar bem claro que aquele pedido é pra levar.
export function orderLabel(order: { table: { label: string } | null; customer: { name: string } | null }) {
  return order.table?.label ?? `TAKEAWAY — ${order.customer?.name ?? "Cliente"}`;
}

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

// Cor/status da mesa na planta. Verde só enquanto a sessão não está aberta
// — uma vez aprovada (ABERTA), a mesa nunca mais volta a ficar verde por
// conta própria, mesmo com todos os pedidos já entregues: só "Liberar mesa"
// a traz de volta pra livre. Dentro de uma sessão aberta, "o pior pedido
// ganha": pedido recém-chegado ainda sem iniciar (RECEIVED) é o que mais
// precisa de atenção, então fica "a pedir" (laranja) mesmo que outro pedido
// já esteja em preparo ao mesmo tempo; qualquer outro caso (nada em aberto,
// ou tudo em preparo/pronto) é "ocupada" (vermelho). PENDING_CONFIRMATION
// nunca entra aqui (ainda nem chegou na cozinha de verdade) — quem chama
// essa função já deve ter filtrado esse status fora.
export type TableOrderStatus = "LIVRE" | "A_PEDIR" | "OCUPADA";
export type TableSessionStatus = "LIVRE" | "PENDENTE" | "ABERTA";

export function tableOrderStatus(
  sessionStatus: TableSessionStatus,
  activeOrderStatuses: string[]
): TableOrderStatus {
  if (sessionStatus !== "ABERTA") return "LIVRE";
  if (activeOrderStatuses.some((s) => s === "RECEIVED")) return "A_PEDIR";
  return "OCUPADA";
}

// Pedido com quantidade fora do normal de um mesmo item (ex.: alguém pedindo
// de brincadeira, ou um engano de digitação) vai primeiro pra caixa
// confirmar antes de chegar na cozinha, em vez de entrar direto na fila de
// preparo. Não vale pro pedido feito pelo próprio balcão (ver cart/submit).
export const ANOMALOUS_QUANTITY_THRESHOLD = 8;

export function isAnomalousCart(items: { quantity: number }[]): boolean {
  return items.some((item) => item.quantity >= ANOMALOUS_QUANTITY_THRESHOLD);
}

export function parseDateRangeParams(from?: string, to?: string) {
  const todayStr = new Date().toISOString().slice(0, 10);
  const fromStr = from || todayStr;
  const toStr = to || fromStr;
  const fromDate = new Date(`${fromStr}T00:00:00.000Z`);
  const toDate = new Date(`${toStr}T23:59:59.999Z`);
  return { fromStr, toStr, fromDate, toDate };
}

// Todas as datas "YYYY-MM-DD" entre fromStr e toStr (inclusive) — base do
// gráfico de vendas em formato calendário (um grupo de barras por dia real
// do período, não por "segunda genérica").
export function dateKeysInRange(fromStr: string, toStr: string): string[] {
  const keys: string[] = [];
  const cursor = new Date(`${fromStr}T00:00:00.000Z`);
  const end = new Date(`${toStr}T00:00:00.000Z`);
  while (cursor.getTime() <= end.getTime()) {
    keys.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return keys;
}

type WeekdayEn = "Sun" | "Mon" | "Tue" | "Wed" | "Thu" | "Fri" | "Sat";
const WEEKDAY_PT_SHORT: Record<string, string> = {
  Mon: "Seg",
  Tue: "Ter",
  Wed: "Qua",
  Thu: "Qui",
  Fri: "Sex",
  Sat: "Sáb",
  Sun: "Dom",
};
const WEEKDAY_PT_LONG: Record<string, string> = {
  Mon: "Segunda-feira",
  Tue: "Terça-feira",
  Wed: "Quarta-feira",
  Thu: "Quinta-feira",
  Fri: "Sexta-feira",
  Sat: "Sábado",
  Sun: "Domingo",
};
// Segunda a domingo, pra exibir o card "mais vendido por dia da semana"
// numa ordem que faz sentido de negócio (não a ordem do Date.getDay()).
export const WEEKDAY_ORDER_MON_FIRST = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

// Extrai data/hora de um pedido NO FUSO DO RESTAURANTE, numa chamada só —
// base pro gráfico de vendas em formato calendário (dia real x hora) e pro
// card de prato mais vendido por dia da semana.
export function getLocalDateParts(timezone: string, date: Date) {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
    weekday: "short",
  });
  const parts = formatter.formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const year = get("year");
  const month = get("month");
  const day = get("day");
  const hourStr = get("hour");
  const weekdayEn = get("weekday") as WeekdayEn;

  return {
    dateKey: `${year}-${month}-${day}`,
    dayLabel: `${day}/${month}`,
    hour: hourStr === "24" ? 0 : Number(hourStr),
    weekdayEn,
    weekdayShort: WEEKDAY_PT_SHORT[weekdayEn] ?? weekdayEn,
    weekdayLong: WEEKDAY_PT_LONG[weekdayEn] ?? weekdayEn,
  };
}
