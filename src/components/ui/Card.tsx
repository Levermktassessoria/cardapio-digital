const PADDING_CLASSES = {
  none: "",
  sm: "p-3",
  md: "p-6",
};

// `padding` em vez de deixar o chamador empurrar `p-*` pelo `className` —
// Tailwind não garante que uma classe de padding "depois" no texto vença
// uma "antes" (a ordem que importa é a do CSS gerado, não a do atributo),
// então duas classes de padding juntas não são confiáveis.
export function Card({
  className = "",
  padding = "md",
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { padding?: keyof typeof PADDING_CLASSES }) {
  return (
    <div
      className={`rounded-lg border border-border bg-surface shadow-card ${PADDING_CLASSES[padding]} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
