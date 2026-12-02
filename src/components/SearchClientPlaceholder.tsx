export function SearchClientPlaceholder({ what }: { what: string }) {
  return (
    <div className="rounded-xl border border-dashed bg-white p-8 text-center text-sm text-neutral-500">
      Busque um cliente no seletor no topo da página pra ver e editar {what} dele.
    </div>
  );
}
