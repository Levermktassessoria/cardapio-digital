"use client";

import { OverridableCardShell } from "@/components/dashboard/OverridableCardShell";
import { useOverridableCard } from "@/components/dashboard/useOverridableCard";
import { CategoryTag } from "@/components/ui/CategoryTag";
import { Table, TableHeaderRow, TableHeaderCell, TableRow, TableCell } from "@/components/ui/Table";
import type { TopViewedItem } from "@/lib/actions/dashboard";

export function TopViewedCard({
  initialData,
  defaultFrom,
  defaultTo,
  fetchAction,
}: {
  initialData: TopViewedItem[];
  defaultFrom: string;
  defaultTo: string;
  fetchAction: (from: string, to: string) => Promise<TopViewedItem[]>;
}) {
  const card = useOverridableCard(initialData, defaultFrom, defaultTo, fetchAction);

  return (
    <OverridableCardShell
      title="Mais vistos no cardápio"
      from={card.from}
      to={card.to}
      onChange={card.handleChange}
      isOverridden={card.isOverridden}
      onFollowPage={card.handleFollowPage}
      expanded={card.expanded}
      onExpandChange={card.setExpanded}
      loading={card.isPending}
    >
      {card.data.length === 0 && (
        <p className="text-sm text-text-muted">
          Sem visualizações nesse período — aparece conforme os clientes abrem o cardápio.
        </p>
      )}
      {card.data.length > 0 && (
        <Table>
          <thead>
            <TableHeaderRow>
              <TableHeaderCell>Prato</TableHeaderCell>
              <TableHeaderCell>Vistos</TableHeaderCell>
              <TableHeaderCell>Pedidos</TableHeaderCell>
              <TableHeaderCell>Conversão</TableHeaderCell>
            </TableHeaderRow>
          </thead>
          <tbody>
            {card.data.map((item) => (
              <TableRow key={item.id}>
                <TableCell>
                  {item.name}
                  {item.category && <CategoryTag>{item.category}</CategoryTag>}
                </TableCell>
                <TableCell>{item.views}</TableCell>
                <TableCell>{item.sold}</TableCell>
                <TableCell>{item.conversion.toFixed(0)}%</TableCell>
              </TableRow>
            ))}
          </tbody>
        </Table>
      )}
    </OverridableCardShell>
  );
}
