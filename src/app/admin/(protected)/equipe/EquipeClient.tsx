"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  createCargo,
  createEmployee,
  deleteCargo,
  deleteEmployee,
  renameCargo,
  resetEmployeePassword,
  toggleEmployeeActive,
  updateCargoPermission,
  updateEmployeeCargo,
} from "@/lib/actions/team";
import { ConfirmDialog, type ConfirmRequest } from "@/components/ConfirmDialog";
import type { Feature } from "@/lib/session";

const FEATURE_LABELS: Record<Feature, string> = {
  dashboard: "Dashboard",
  pedidos: "Pedidos",
  cardapio: "Cardápio",
  ambientes: "Ambientes",
  promocoes: "Promoções",
  mesas: "Mesas",
  avaliacoes: "Avaliações",
  configuracoes: "Configurações",
  encomendas: "Encomendas",
};

type PermissionView = { feature: Feature; canView: boolean; canEdit: boolean };
type CargoView = { id: string; name: string; employeeCount: number; permissions: PermissionView[] };
type EmployeeView = {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  cargoId: string | null;
  cargo: { name: string } | null;
};

export function EquipeClient({ cargos, employees }: { cargos: CargoView[]; employees: EmployeeView[] }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState<ConfirmRequest | null>(null);

  function refresh() {
    router.refresh();
  }

  return (
    <div className="max-w-4xl space-y-8">
      <div>
        <h1 className="text-xl font-semibold">Equipe</h1>
        <p className="mt-1 text-sm text-neutral-500">
          Crie cargos com permissões por funcionalidade e contas de funcionário ligadas a cada cargo.
        </p>
      </div>

      <CargosSection cargos={cargos} onChanged={refresh} onConfirm={setConfirming} />
      <EmployeesSection employees={employees} cargos={cargos} onChanged={refresh} onConfirm={setConfirming} />

      <ConfirmDialog request={confirming} onClose={() => setConfirming(null)} />
    </div>
  );
}

function CargosSection({
  cargos,
  onChanged,
  onConfirm,
}: {
  cargos: CargoView[];
  onChanged: () => void;
  onConfirm: (req: ConfirmRequest) => void;
}) {
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function submitCreate(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    const res = await createCargo(trimmed);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setNewName("");
    setCreating(false);
    setError(null);
    onChanged();
  }

  function confirmDelete(cargo: CargoView) {
    onConfirm({
      title: "Excluir cargo",
      message:
        cargo.employeeCount > 0
          ? `${cargo.employeeCount} funcionário(s) está(ão) usando o cargo "${cargo.name}" — ao excluir, ele(s) ficam SEM NENHUM ACESSO até você atribuir outro cargo. Tem certeza?`
          : `Excluir o cargo "${cargo.name}"?`,
      confirmLabel: "Excluir",
      danger: true,
      onConfirm: async () => {
        await deleteCargo(cargo.id);
        onChanged();
      },
    });
  }

  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold text-neutral-900">Cargos</h2>

      {cargos.map((cargo) => (
        <CargoCard
          key={cargo.id}
          cargo={cargo}
          onChanged={onChanged}
          onDelete={() => confirmDelete(cargo)}
          onConfirm={onConfirm}
        />
      ))}

      {cargos.length === 0 && (
        <p className="rounded-xl border bg-white px-4 py-6 text-center text-sm text-neutral-400">
          Nenhum cargo criado ainda.
        </p>
      )}

      {creating ? (
        <form onSubmit={submitCreate} className="flex items-center gap-2 rounded-xl border bg-white p-3">
          <input
            autoFocus
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Nome do cargo (ex: Garçom, Gerente)"
            className="flex-1 rounded-lg border px-3 py-1.5 text-sm"
          />
          <button className="rounded-lg bg-neutral-900 px-3 py-1.5 text-sm font-medium text-white">Criar</button>
          <button
            type="button"
            onClick={() => {
              setCreating(false);
              setError(null);
            }}
            className="rounded-lg border px-3 py-1.5 text-sm text-neutral-500"
          >
            Cancelar
          </button>
        </form>
      ) : (
        <button
          onClick={() => setCreating(true)}
          className="w-full rounded-xl border border-dashed px-3 py-2 text-sm text-neutral-500 hover:bg-neutral-50"
        >
          + Novo cargo
        </button>
      )}
      {error && <p className="text-xs text-red-600">{error}</p>}
    </section>
  );
}

// Card fechado por padrão (só nome + contagem) — abre ao clicar pra mostrar
// a grade de permissões. Diferente de antes, nada se salva sozinho ao
// marcar um quadrado: as mudanças (nome e permissões) ficam num rascunho
// local e só valem de verdade depois de "Salvar", sempre com uma
// confirmação do próprio sistema (nunca window.confirm do navegador).
function CargoCard({
  cargo,
  onChanged,
  onDelete,
  onConfirm,
}: {
  cargo: CargoView;
  onChanged: () => void;
  onDelete: () => void;
  onConfirm: (req: ConfirmRequest) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  // "saved*" só é lido na primeira montagem (key=cargo.id garante que não
  // reinicia à toa) — depois disso só muda quando ESTE card salva com
  // sucesso, nunca por causa de um refresh de outro card/funcionário.
  const [savedName, setSavedName] = useState(cargo.name);
  const [savedPermissions, setSavedPermissions] = useState(cargo.permissions);
  const [nameValue, setNameValue] = useState(cargo.name);
  const [draftPermissions, setDraftPermissions] = useState(cargo.permissions);
  const [saving, setSaving] = useState(false);

  const trimmedName = nameValue.trim();
  const permissionChanges = draftPermissions.filter((p) => {
    const original = savedPermissions.find((o) => o.feature === p.feature)!;
    return original.canView !== p.canView || original.canEdit !== p.canEdit;
  });
  const isDirty = (trimmedName && trimmedName !== savedName) || permissionChanges.length > 0;

  function toggleDraftPermission(feature: Feature, field: "canView" | "canEdit") {
    setDraftPermissions((prev) =>
      prev.map((p) => {
        if (p.feature !== feature) return p;
        const next = { ...p, [field]: !p[field] };
        // editar implica ver — marcar "editar" liga "ver" junto; desmarcar "ver" desliga "editar" também
        if (field === "canEdit" && next.canEdit) next.canView = true;
        if (field === "canView" && !next.canView) next.canEdit = false;
        return next;
      })
    );
  }

  function cancelEdits() {
    setNameValue(savedName);
    setDraftPermissions(savedPermissions);
  }

  function confirmSave() {
    const nextName = trimmedName || savedName;
    const changeParts: string[] = [];
    if (nextName !== savedName) changeParts.push(`nome pra "${nextName}"`);
    if (permissionChanges.length > 0) changeParts.push(`${permissionChanges.length} permissão(ões)`);

    onConfirm({
      title: "Salvar cargo",
      message: `Salvar alterações no cargo "${savedName}"${changeParts.length ? ` (${changeParts.join(", ")})` : ""}?`,
      confirmLabel: "Salvar",
      onConfirm: async () => {
        setSaving(true);
        if (nextName !== savedName) await renameCargo(cargo.id, nextName);
        for (const perm of permissionChanges) {
          await updateCargoPermission(cargo.id, perm.feature, { canView: perm.canView, canEdit: perm.canEdit });
        }
        setSavedName(nextName);
        setSavedPermissions(draftPermissions);
        setNameValue(nextName);
        setSaving(false);
        onChanged();
      },
    });
  }

  return (
    <div className="rounded-xl border bg-white">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full touch-manipulation items-center justify-between gap-2 px-4 py-3 text-left"
      >
        <span className="text-sm font-semibold text-neutral-900">{savedName}</span>
        <span className="flex items-center gap-3">
          <span className="text-xs text-neutral-400">
            {cargo.employeeCount} funcionário{cargo.employeeCount !== 1 ? "s" : ""}
          </span>
          <span className={`text-neutral-400 transition-transform ${expanded ? "rotate-180" : ""}`}>▾</span>
        </span>
      </button>

      {expanded && (
        <div className="space-y-3 border-t px-4 py-3">
          <div>
            <label className="mb-1 block text-xs text-neutral-500">Nome do cargo</label>
            <input
              value={nameValue}
              onChange={(e) => setNameValue(e.target.value)}
              className="w-full rounded-lg border px-2.5 py-1.5 text-sm"
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-neutral-500">
                  <th className="py-1.5 font-medium">Funcionalidade</th>
                  <th className="w-20 py-1.5 text-center font-medium">Ver</th>
                  <th className="w-20 py-1.5 text-center font-medium">Editar</th>
                </tr>
              </thead>
              <tbody>
                {draftPermissions.map((perm) => (
                  <tr key={perm.feature} className="border-b last:border-0">
                    <td className="py-1.5 text-neutral-700">{FEATURE_LABELS[perm.feature]}</td>
                    <td className="py-1.5 text-center">
                      <input
                        type="checkbox"
                        checked={perm.canView}
                        onChange={() => toggleDraftPermission(perm.feature, "canView")}
                        className="h-4 w-4"
                      />
                    </td>
                    <td className="py-1.5 text-center">
                      <input
                        type="checkbox"
                        checked={perm.canEdit}
                        onChange={() => toggleDraftPermission(perm.feature, "canEdit")}
                        className="h-4 w-4"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between gap-2 border-t pt-3">
            <button onClick={onDelete} className="touch-manipulation text-xs text-red-600 hover:underline">
              Excluir cargo
            </button>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={cancelEdits}
                disabled={!isDirty}
                className="touch-manipulation rounded-lg border px-3 py-1.5 text-sm text-neutral-500 disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmSave}
                disabled={!isDirty || saving}
                className="touch-manipulation rounded-lg bg-neutral-900 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50"
              >
                {saving ? "Salvando..." : "Salvar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function EmployeeRow({
  employee,
  cargos,
  onChanged,
  onDeleteClick,
}: {
  employee: EmployeeView;
  cargos: CargoView[];
  onChanged: () => void;
  onDeleteClick: () => void;
}) {
  const [resetting, setResetting] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [resetError, setResetError] = useState<string | null>(null);

  async function submitReset() {
    const res = await resetEmployeePassword(employee.id, newPassword);
    if (!res.ok) {
      setResetError(res.error);
      return;
    }
    setNewPassword("");
    setResetError(null);
    setResetting(false);
  }

  return (
    <div className="rounded-xl border bg-white p-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-[160px] flex-1">
          <p className="text-sm font-medium text-neutral-900">{employee.name}</p>
          <p className="text-xs text-neutral-500">{employee.email}</p>
        </div>
        <select
          value={employee.cargoId ?? ""}
          onChange={(e) => {
            updateEmployeeCargo(employee.id, e.target.value).then(() => onChanged());
          }}
          className="rounded-lg border px-2 py-1.5 text-sm"
        >
          <option value="" disabled>
            Sem cargo (sem acesso)
          </option>
          {cargos.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <button
          onClick={() => toggleEmployeeActive(employee.id, !employee.isActive).then(() => onChanged())}
          className={`rounded-full px-2.5 py-1 text-xs font-medium ${
            employee.isActive ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
          }`}
        >
          {employee.isActive ? "Ativo" : "Desativado"}
        </button>
        <button
          onClick={() => setResetting((v) => !v)}
          className="rounded-lg border px-2.5 py-1 text-xs text-neutral-600 hover:bg-neutral-50"
        >
          Resetar senha
        </button>
        <button onClick={onDeleteClick} className="text-xs text-red-600 hover:underline">
          Excluir
        </button>
      </div>

      {resetting && (
        <div className="mt-2 flex items-center gap-2 border-t pt-2">
          <input
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Nova senha (mínimo 6 caracteres)"
            className="flex-1 rounded-lg border px-2.5 py-1.5 text-sm"
          />
          <button
            onClick={submitReset}
            className="rounded-lg bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white"
          >
            Salvar
          </button>
          <button
            onClick={() => {
              setResetting(false);
              setResetError(null);
              setNewPassword("");
            }}
            className="rounded-lg border px-3 py-1.5 text-xs text-neutral-500"
          >
            Cancelar
          </button>
        </div>
      )}
      {resetError && <p className="mt-1 text-xs text-red-600">{resetError}</p>}
    </div>
  );
}

function EmployeesSection({
  employees,
  cargos,
  onChanged,
  onConfirm,
}: {
  employees: EmployeeView[];
  cargos: CargoView[];
  onChanged: () => void;
  onConfirm: (req: ConfirmRequest) => void;
}) {
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [cargoId, setCargoId] = useState(cargos[0]?.id ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  // Se um cargo for criado depois que esse formulário já estava montado (ex:
  // cria o cargo primeiro, sem recarregar a página, e já tenta criar um
  // funcionário em seguida), o estado inicial do useState acima não se
  // atualiza sozinho — sem isso, cargoId ficava preso em "" pra sempre.
  useEffect(() => {
    if (!cargoId && cargos[0]) setCargoId(cargos[0].id);
  }, [cargos, cargoId]);

  async function submitCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!cargoId) {
      setError("Crie um cargo primeiro.");
      return;
    }
    setPending(true);
    setError(null);
    const res = await createEmployee({ name, email, password, cargoId });
    setPending(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setName("");
    setEmail("");
    setPassword("");
    setCreating(false);
    onChanged();
  }

  function confirmDelete(employee: EmployeeView) {
    onConfirm({
      title: "Excluir funcionário",
      message: `Excluir a conta de ${employee.name} (${employee.email})? Isso não pode ser desfeito.`,
      confirmLabel: "Excluir",
      danger: true,
      onConfirm: async () => {
        await deleteEmployee(employee.id);
        onChanged();
      },
    });
  }

  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold text-neutral-900">Funcionários</h2>

      <div className="space-y-2">
        {employees.map((employee) => (
          <EmployeeRow
            key={employee.id}
            employee={employee}
            cargos={cargos}
            onChanged={onChanged}
            onDeleteClick={() => confirmDelete(employee)}
          />
        ))}

        {employees.length === 0 && (
          <p className="rounded-xl border bg-white px-4 py-6 text-center text-sm text-neutral-400">
            Nenhum funcionário cadastrado ainda.
          </p>
        )}
      </div>

      {creating ? (
        <form onSubmit={submitCreate} className="space-y-2 rounded-xl border bg-white p-3">
          <div className="flex gap-2">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nome"
              className="flex-1 rounded-lg border px-3 py-1.5 text-sm"
            />
            <input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              type="email"
              placeholder="Email"
              className="flex-1 rounded-lg border px-3 py-1.5 text-sm"
            />
          </div>
          <div className="flex gap-2">
            <input
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              type="text"
              placeholder="Senha (mínimo 6 caracteres)"
              className="flex-1 rounded-lg border px-3 py-1.5 text-sm"
            />
            <select
              value={cargoId}
              onChange={(e) => setCargoId(e.target.value)}
              className="flex-1 rounded-lg border px-3 py-1.5 text-sm"
            >
              {cargos.length === 0 && <option value="">Crie um cargo primeiro</option>}
              {cargos.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex gap-2">
            <button
              disabled={pending}
              className="flex-1 rounded-lg bg-neutral-900 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-60"
            >
              {pending ? "Criando..." : "Criar funcionário"}
            </button>
            <button
              type="button"
              onClick={() => {
                setCreating(false);
                setError(null);
              }}
              className="rounded-lg border px-3 py-1.5 text-sm text-neutral-500"
            >
              Cancelar
            </button>
          </div>
          {error && <p className="text-xs text-red-600">{error}</p>}
        </form>
      ) : (
        <button
          onClick={() => setCreating(true)}
          className="w-full rounded-xl border border-dashed px-3 py-2 text-sm text-neutral-500 hover:bg-neutral-50"
        >
          + Novo funcionário
        </button>
      )}
    </section>
  );
}
