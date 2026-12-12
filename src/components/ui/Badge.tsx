type Status = "success" | "warning" | "danger" | "neutral";

const STATUS_CLASSES: Record<Status, string> = {
  success: "bg-success text-on-accent",
  warning: "bg-warning text-on-accent",
  danger: "bg-danger text-on-accent",
  neutral: "border border-border text-text-muted",
};

export function Badge({ status = "neutral", children }: { status?: Status; children: React.ReactNode }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${STATUS_CLASSES[status]}`}>
      {children}
    </span>
  );
}
