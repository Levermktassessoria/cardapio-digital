// Horário de funcionamento de verdade (diferente de Restaurant.openingHoursText,
// que é só texto livre pra mostrar na tela) — usado só pra validar/gerar o
// horário de retirada do takeaway. Funções puras, sem Prisma aqui dentro;
// quem chama passa as linhas de BusinessHours já buscadas do banco.

import { parseHHmm, isWindowActive, getCurrentMinutesInTimezone } from "@/lib/menu-schedule";

// Antecedência padrão do takeaway comum (tempo de preparo normal). Pedidos
// de uma categoria com MenuCategory.minAdvanceNoticeMinutes usam o maior
// valor entre este e a antecedência exigida pelas categorias no carrinho.
export const DEFAULT_TAKEAWAY_LEAD_MINUTES = 20;

export type BusinessHoursRow = {
  dayOfWeek: number; // 0=domingo..6=sábado, igual Date.getDay()
  startTime: string; // "HH:mm"
  endTime: string; // "HH:mm"
};

// Mesmo truque de "formatar a mesma data no fuso certo" já usado em
// getLocalDateParts (src/lib/order-analytics.ts) — aqui só pra extrair o dia
// da semana, não hora/minuto (isso já existe em getCurrentMinutesInTimezone).
function getDayOfWeekInTimezone(timezone: string, at: Date): number {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const [year, month, day] = formatter.format(at).split("-").map(Number);
  // O horário em si não importa pro dia da semana — só a data de
  // calendário, por isso meio-dia fixo evita qualquer ambiguidade de DST.
  return new Date(year, month - 1, day, 12).getDay();
}

// Descobre o deslocamento (em minutos) do fuso em relação ao UTC NESSE
// instante específico (varia com horário de verão) — base pra converter um
// horário "de parede" (ex.: 19:30 em Lisboa) pro instante UTC real.
function getTimezoneOffsetMinutes(timezone: string, at: Date): number {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const parts = Object.fromEntries(formatter.formatToParts(at).map((p) => [p.type, p.value]));
  const asIfUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour),
    Number(parts.minute),
    Number(parts.second)
  );
  return (asIfUtc - at.getTime()) / 60000;
}

// Converte "neste dia de calendário, às HH:mm, no fuso do restaurante" pro
// instante UTC real (o que fica guardado em Order.pickupAt).
function zonedWallTimeToUtc(timezone: string, year: number, month: number, day: number, minutesOfDay: number): Date {
  const hour = Math.floor(minutesOfDay / 60);
  const minute = minutesOfDay % 60;
  const guess = new Date(Date.UTC(year, month - 1, day, hour, minute));
  const offsetMinutes = getTimezoneOffsetMinutes(timezone, guess);
  return new Date(guess.getTime() - offsetMinutes * 60000);
}

// O instante `at` cai dentro de algum intervalo configurado pro dia da
// semana correspondente (no fuso do restaurante)?
export function isWithinBusinessHours(hours: BusinessHoursRow[], at: Date, timezone: string): boolean {
  const dayOfWeek = getDayOfWeekInTimezone(timezone, at);
  const minutesOfDay = getCurrentMinutesInTimezone(timezone, at);
  return hours
    .filter((h) => h.dayOfWeek === dayOfWeek)
    .some((h) => isWindowActive(h.startTime, h.endTime, minutesOfDay));
}

// Gera os horários de retirada que o cliente pode escolher — passos de
// `stepMinutes`, começando em "agora + leadTimeMinutes" (tempo mínimo de
// preparo antes de poder retirar), avançando pelos próximos dias até juntar
// o suficiente ou esgotar `maxDaysAhead`. Nunca sugere um horário que já
// passou nem fora do funcionamento configurado.
export function nextAvailableSlots(
  hours: BusinessHoursRow[],
  timezone: string,
  {
    now = new Date(),
    stepMinutes = 15,
    leadTimeMinutes = DEFAULT_TAKEAWAY_LEAD_MINUTES,
    maxSlots = 40,
    maxDaysAhead = 7,
  }: {
    now?: Date;
    stepMinutes?: number;
    leadTimeMinutes?: number;
    maxSlots?: number;
    maxDaysAhead?: number;
  } = {}
): Date[] {
  if (hours.length === 0) return [];

  const slots: Date[] = [];
  const earliest = new Date(now.getTime() + leadTimeMinutes * 60000);

  for (let dayOffset = 0; dayOffset <= maxDaysAhead && slots.length < maxSlots; dayOffset++) {
    const dayFormatter = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    const probe = new Date(now.getTime() + dayOffset * 24 * 60 * 60000);
    const [year, month, day] = dayFormatter.format(probe).split("-").map(Number);
    const dayOfWeek = new Date(year, month - 1, day, 12).getDay();

    const windowsToday = hours
      .filter((h) => h.dayOfWeek === dayOfWeek)
      .map((h) => ({ start: parseHHmm(h.startTime), end: parseHHmm(h.endTime) }))
      .filter((w): w is { start: number; end: number } => w.start !== null && w.end !== null && w.start < w.end)
      .sort((a, b) => a.start - b.start);

    for (const window of windowsToday) {
      for (let minutesOfDay = window.start; minutesOfDay < window.end; minutesOfDay += stepMinutes) {
        const slot = zonedWallTimeToUtc(timezone, year, month, day, minutesOfDay);
        if (slot >= earliest) slots.push(slot);
        if (slots.length >= maxSlots) break;
      }
      if (slots.length >= maxSlots) break;
    }
  }

  return slots;
}
