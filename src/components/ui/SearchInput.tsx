"use client";

import { Search } from "lucide-react";

// Usado em QUALQUER busca do admin (header global, listas de cardápio,
// pedidos, equipe...) — um componente só, nunca reimplementado por tela.
// O fundo SEMPRE acompanha o modo (surface) — nunca fixo claro, porque no
// modo escuro o texto digitado é branco; uma barra clara aqui deixaria o
// texto ilegível.
export function SearchInput({
  className = "",
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className={`relative ${className}`}>
      <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
      <input
        type="search"
        className="h-10 w-full rounded-full border border-border-input bg-surface pl-9 pr-4 text-sm text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-accent-end"
        {...props}
      />
    </div>
  );
}
