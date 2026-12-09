// "Cardápio inteligente": prioriza categorias conforme a hora do dia (ex.: café
// da manhã primeiro de manhã, almoço primeiro no horário de almoço) sem nunca
// esconder nada — só reordena, o resto continua a uma aba de distância.

export function parseHHmm(value: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

export function getCurrentMinutesInTimezone(timezone: string, now: Date = new Date()): number {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const parts = formatter.formatToParts(now);
  const hours = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const minutes = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
  return hours * 60 + minutes;
}

export function isWindowActive(
  startTime: string | null,
  endTime: string | null,
  nowMinutes: number
): boolean {
  if (!startTime || !endTime) return false;
  const start = parseHHmm(startTime);
  const end = parseHHmm(endTime);
  if (start === null || end === null) return false;

  if (start === end) return true; // janela de 24h
  if (start < end) return nowMinutes >= start && nowMinutes < end;
  // atravessa a meia-noite (ex.: 22:00 -> 02:00)
  return nowMinutes >= start || nowMinutes < end;
}

// Diferente de MenuCategory: aqui nulo em startTime/endTime significa
// "sempre ativo" (sem horário = nunca esconde), em vez de "sem prioridade".
export function isFeaturedGroupActiveNow(
  startTime: string | null,
  endTime: string | null,
  nowMinutes: number
): boolean {
  if (!startTime || !endTime) return true;
  return isWindowActive(startTime, endTime, nowMinutes);
}

export function sortCategoriesBySchedule<T extends { startTime: string | null; endTime: string | null }>(
  categories: T[],
  timezone: string,
  now: Date = new Date()
): (T & { isActiveNow: boolean })[] {
  const nowMinutes = getCurrentMinutesInTimezone(timezone, now);
  const withFlag = categories.map((cat) => ({
    ...cat,
    isActiveNow: isWindowActive(cat.startTime, cat.endTime, nowMinutes),
  }));

  const active = withFlag.filter((cat) => cat.isActiveNow);
  const rest = withFlag.filter((cat) => !cat.isActiveNow);
  return [...active, ...rest];
}
