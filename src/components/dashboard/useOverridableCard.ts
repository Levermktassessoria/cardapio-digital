"use client";

import { useState, useTransition } from "react";

// Estado compartilhado por todo card com período PRÓPRIO, independente do
// filtro de data da página — ao escolher outra data aqui, só este card
// recarrega (via `fetchAction`, uma server action), o resto da página
// continua igual. Se o componente que usa este hook for renderizado pela
// página com uma `key` baseada no período dela (ver page.tsx), trocar o
// filtro da página sempre remonta o card do zero, descartando qualquer
// sobreposição local — é assim que ele "volta a seguir a página" sozinho.
//
// Importante: isso é um HOOK (não um componente), pensado pra ser chamado
// de dentro de componentes client pequenos e específicos por card — nunca
// um wrapper genérico que recebe uma função de render como prop vinda de
// um Server Component (funções não cruzam a fronteira servidor/cliente,
// só os dados e a referência de uma server action em si).
export function useOverridableCard<T>(
  initialData: T,
  defaultFrom: string,
  defaultTo: string,
  fetchAction: (from: string, to: string) => Promise<T>
) {
  const [override, setOverride] = useState<{ from: string; to: string } | null>(null);
  const [data, setData] = useState(initialData);
  const [expanded, setExpanded] = useState(false);
  const [isPending, startTransition] = useTransition();

  const from = override?.from ?? defaultFrom;
  const to = override?.to ?? defaultTo;

  function handleChange(newFrom: string, newTo: string) {
    setOverride({ from: newFrom, to: newTo });
    startTransition(() => {
      fetchAction(newFrom, newTo).then(setData);
    });
  }

  function handleFollowPage() {
    setOverride(null);
    setData(initialData);
  }

  return {
    from,
    to,
    data,
    expanded,
    setExpanded,
    isPending,
    isOverridden: override !== null,
    handleChange,
    handleFollowPage,
  };
}
