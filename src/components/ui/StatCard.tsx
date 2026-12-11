import type { LucideIcon } from "lucide-react";

// Paleta fixa pros ícones de StatCard — distingue categorias de métrica à
// primeira vista (igual a referência: verde/azul/laranja/roxo por tipo),
// não é a cor de marca repetida em todo card.
const ICON_BG: Record<string, string> = {
  green: "bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400",
  blue: "bg-sky-100 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400",
  orange: "bg-orange-100 text-orange-600 dark:bg-orange-500/15 dark:text-orange-400",
  purple: "bg-purple-100 text-purple-600 dark:bg-purple-500/15 dark:text-purple-400",
};

export function StatCard({
  label,
  value,
  icon: Icon,
  iconColor = "orange",
  delta,
}: {
  label: string;
  value: string | number;
  icon?: LucideIcon;
  iconColor?: keyof typeof ICON_BG;
  delta?: { label: string; direction: "up" | "down" };
}) {
  return (
    <div className="rounded-xl border border-border bg-surface p-5 shadow-card">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium text-text-muted">{label}</p>
        {Icon && (
          <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${ICON_BG[iconColor]}`}>
            <Icon size={16} />
          </span>
        )}
      </div>
      <p className="mt-2 text-2xl font-bold text-text">{value}</p>
      {delta && (
        <span
          className={`mt-1 inline-block text-xs font-semibold ${
            delta.direction === "up" ? "text-success" : "text-danger"
          }`}
        >
          {delta.direction === "up" ? "▲" : "▼"} {delta.label}
        </span>
      )}
    </div>
  );
}
