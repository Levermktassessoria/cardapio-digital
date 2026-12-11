"use client";

import { HourHistogramChart } from "@/components/HourHistogramChart";
import { OverridableCardShell } from "@/components/dashboard/OverridableCardShell";
import { useOverridableCard } from "@/components/dashboard/useOverridableCard";

export function HourTotalsCard({
  initialData,
  defaultFrom,
  defaultTo,
  fetchAction,
}: {
  initialData: number[];
  defaultFrom: string;
  defaultTo: string;
  fetchAction: (from: string, to: string) => Promise<number[]>;
}) {
  const card = useOverridableCard(initialData, defaultFrom, defaultTo, fetchAction);

  return (
    <OverridableCardShell
      title="Pedidos de takeaway por horário"
      description="Soma de todo o período — em que horas o takeaway mais recebe pedido"
      from={card.from}
      to={card.to}
      onChange={card.handleChange}
      isOverridden={card.isOverridden}
      onFollowPage={card.handleFollowPage}
      expanded={card.expanded}
      onExpandChange={card.setExpanded}
      loading={card.isPending}
    >
      <HourHistogramChart hours={card.data} />
    </OverridableCardShell>
  );
}
