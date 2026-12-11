"use client";

import { SalesCalendarChart } from "@/components/SalesCalendarChart";
import { OverridableCardShell } from "@/components/dashboard/OverridableCardShell";
import { useOverridableCard } from "@/components/dashboard/useOverridableCard";
import type { SalesDay } from "@/lib/actions/dashboard";

export function SalesByDayHourCard({
  initialData,
  defaultFrom,
  defaultTo,
  fetchAction,
}: {
  initialData: SalesDay[];
  defaultFrom: string;
  defaultTo: string;
  fetchAction: (from: string, to: string) => Promise<SalesDay[]>;
}) {
  const card = useOverridableCard(initialData, defaultFrom, defaultTo, fetchAction);
  const bestDay =
    card.data.length > 0 ? card.data.reduce((best, d) => (d.total > best.total ? d : best)) : null;

  return (
    <OverridableCardShell
      title="Vendas por dia e hora"
      description="Um grupo de barras por dia do período, 24h cada — clique numa barra pra ver os pratos daquele horário"
      from={card.from}
      to={card.to}
      onChange={card.handleChange}
      isOverridden={card.isOverridden}
      onFollowPage={card.handleFollowPage}
      expanded={card.expanded}
      onExpandChange={card.setExpanded}
      loading={card.isPending}
    >
      {bestDay && bestDay.total > 0 && (
        <p className="mb-3 rounded-lg bg-warning/10 px-3 py-2 text-sm text-warning">
          🏆 {bestDay.weekdayShort}, {bestDay.dayLabel}: dia com mais vendas no período ({bestDay.total}{" "}
          {bestDay.total === 1 ? "item vendido" : "itens vendidos"})
        </p>
      )}
      <SalesCalendarChart days={card.data} />
    </OverridableCardShell>
  );
}
