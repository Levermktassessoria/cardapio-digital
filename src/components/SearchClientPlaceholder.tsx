export function SearchClientPlaceholder({ what }: { what: string }) {
  return (
    <div className="rounded-xl border border-dashed border-border bg-surface p-8 text-center text-sm text-text-muted">
      Busque um cliente no seletor no topo da página pra ver e editar {what} dele.
    </div>
  );
}
