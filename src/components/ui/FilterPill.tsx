"use client";

// Pill de filtro com estado selecionado visível (fundo em gradiente) — é o
// componente que resolve o pedido de "mostrar qual data está selecionada"
// no Dashboard, e serve igual pra qualquer outro filtro de lista do admin.
export function FilterPill({
  selected,
  className = "",
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { selected: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={`touch-manipulation whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
        selected
          ? "border-transparent bg-accent-gradient text-on-accent font-bold text-shadow-accent"
          : "border-border bg-surface text-text hover:bg-bg"
      } ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
