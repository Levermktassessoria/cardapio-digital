import { requireSuperAdmin } from "@/lib/session";
import { listAuditLog } from "@/lib/actions/super-admin";

const ACTION_LABEL: Record<string, string> = {
  "auth.login": "Login",
  "client.create": "Cliente criado",
  "client.pause": "Cliente pausado",
  "client.reactivate": "Cliente reativado",
  "restaurant.create": "Restaurante adicionado",
  "restaurant.pause": "Restaurante pausado",
  "restaurant.reactivate": "Restaurante reativado",
  "account.update": "Conta atualizada",
  "menu.item_create": "Prato criado",
  "menu.item_delete": "Prato removido",
  "settings.update": "Configurações do restaurante alteradas",
};

export default async function HistoricoPage() {
  await requireSuperAdmin();
  const logs = await listAuditLog();

  return (
    <div className="overflow-x-auto rounded-xl border bg-white">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b bg-neutral-50 text-left text-neutral-500">
            <th className="px-4 py-2 font-medium">Quando</th>
            <th className="px-4 py-2 font-medium">Quem</th>
            <th className="px-4 py-2 font-medium">Ação</th>
            <th className="px-4 py-2 font-medium">Detalhe</th>
          </tr>
        </thead>
        <tbody>
          {logs.map((log) => (
            <tr key={log.id} className="border-b last:border-0">
              <td className="whitespace-nowrap px-4 py-2 text-neutral-500">
                {new Intl.DateTimeFormat("pt-PT", { dateStyle: "short", timeStyle: "short" }).format(
                  log.createdAt
                )}
              </td>
              <td className="px-4 py-2 text-neutral-900">{log.actorEmail}</td>
              <td className="px-4 py-2 text-neutral-700">{ACTION_LABEL[log.action] ?? log.action}</td>
              <td className="px-4 py-2 text-neutral-500">{log.details ?? "—"}</td>
            </tr>
          ))}
          {logs.length === 0 && (
            <tr>
              <td colSpan={4} className="px-4 py-6 text-center text-neutral-400">
                Nada registrado ainda.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
