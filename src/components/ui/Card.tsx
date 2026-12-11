export function Card({
  className = "",
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`rounded-lg border border-border bg-surface p-6 shadow-card ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
