// Presets de intervalo de data compartilhados pelo filtro da página
// (DateRangeFilter) e pelo seletor por card (DatePickerPopover) — a mesma
// lista, pro usuário nunca ver opções diferentes dependendo de onde está.

export function toDateStr(d: Date) {
  return d.toISOString().slice(0, 10);
}

export function presetRange(daysAgo: number) {
  const end = new Date();
  const start = new Date();
  start.setDate(start.getDate() - daysAgo);
  return { from: toDateStr(start), to: toDateStr(end) };
}

export const DATE_PRESETS = [
  { label: "Hoje", daysAgo: 0 },
  { label: "Ontem até hoje", daysAgo: 1 },
  { label: "7 dias", daysAgo: 7 },
  { label: "30 dias", daysAgo: 30 },
];
