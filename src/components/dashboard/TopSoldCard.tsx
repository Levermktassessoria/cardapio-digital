"use client";

import { OverridableCardShell } from "@/components/dashboard/OverridableCardShell";
import { useOverridableCard } from "@/components/dashboard/useOverridableCard";
import { CategoryTag } from "@/components/ui/CategoryTag";
import type { TopSoldItem } from "@/lib/actions/dashboard";

// Reaproveitado pro "Pratos mais vendidos" (salão+takeaway juntos) e pro
// "Mais pedidos no takeaway" — mesmo conteúdo, só muda título/dados.
export function TopSoldCard({
  title,
  emptyMessage,
  initialData,
  defaultFrom,
  defaultTo,
  fetchAction,
}: {
  title: string;
  emptyMessage: string;
  initialData: TopSoldItem[];
  defaultFrom: string;
  defaultTo: string;
  fetchAction: (from: string, to: string) => Promise<TopSoldItem[]>;
}) {
  const card = useOverridableCard(initialData, defaultFrom, defaultTo, fetchAction);

  return (
    <OverridableCardShell
      title={title}
      from={card.from}
      to={card.to}
      onChange={card.handleChange}
      isOverridden={card.isOverridden}
      onFollowPage={card.handleFollowPage}
      expanded={card.expanded}
      onExpandChange={card.setExpanded}
      loading={card.isPending}
    >
      {card.data.length === 0 && <p className="text-sm text-text-muted">{emptyMessage}</p>}
      <ol className="space-y-2">
        {card.data.map((item, i) => (
          <li key={item.id} className="flex items-center justify-between text-sm text-text">
            <span>
              {i + 1}. {item.name}
              {item.category && <CategoryTag>{item.category}</CategoryTag>}
            </span>
            <span className="shrink-0 font-medium">{item.qty} vendidos</span>
          </li>
        ))}
      </ol>
    </OverridableCardShell>
  );
}
