"use client";

import { AreaChart } from "@/components/charts/AreaChart";
import { OverridableCardShell } from "@/components/dashboard/OverridableCardShell";
import { useOverridableCard } from "@/components/dashboard/useOverridableCard";
import { formatCents } from "@/lib/money";
import type { RevenueByDayPoint } from "@/lib/actions/dashboard";

export function RevenueByDayCard({
  initialData,
  defaultFrom,
  defaultTo,
  fetchAction,
}: {
  initialData: RevenueByDayPoint[];
  defaultFrom: string;
  defaultTo: string;
  fetchAction: (from: string, to: string) => Promise<RevenueByDayPoint[]>;
}) {
  const card = useOverridableCard(initialData, defaultFrom, defaultTo, fetchAction);

  return (
    <OverridableCardShell
      title="Faturação por dia"
      description="Soma do valor faturado por dia do período"
      from={card.from}
      to={card.to}
      onChange={card.handleChange}
      isOverridden={card.isOverridden}
      onFollowPage={card.handleFollowPage}
      expanded={card.expanded}
      onExpandChange={card.setExpanded}
      loading={card.isPending}
    >
      <AreaChart points={card.data} height={260} formatValue={(v) => formatCents(Math.round(v))} />
    </OverridableCardShell>
  );
}
