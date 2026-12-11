// Histograma simples de "pedidos por hora do dia" (24 barras, soma do
// período inteiro) — mesmo padrão de barra em gradiente de marca do
// SalesCalendarChart, só que sem o drill-down por dia (aqui é só "que
// horas o takeaway mais recebe pedido", não qual prato em qual dia).
export function HourHistogramChart({ hours }: { hours: number[] }) {
  const max = Math.max(1, ...hours);
  return (
    <div className="flex h-32 items-end gap-0.5">
      {hours.map((qty, hour) => (
        <div key={hour} className="flex flex-1 flex-col items-center gap-1">
          <div
            className="w-full rounded-t bg-accent-gradient"
            style={{ height: `${Math.max(2, (qty / max) * 100)}%`, opacity: qty === 0 ? 0.15 : 1 }}
            title={`${hour}h — ${qty} ${qty === 1 ? "pedido" : "pedidos"}`}
          />
          {hour % 3 === 0 && <span className="text-[10px] text-text-muted">{hour}h</span>}
        </div>
      ))}
    </div>
  );
}
