import { requireOwnerSession } from "@/lib/session";
import { listCargos, listEmployees } from "@/lib/actions/team";
import { EquipeClient } from "./EquipeClient";

export default async function EquipePage() {
  await requireOwnerSession();
  const [cargos, employees] = await Promise.all([listCargos(), listEmployees()]);

  return <EquipeClient cargos={cargos} employees={employees} />;
}
