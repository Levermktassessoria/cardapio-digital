import Link from "next/link";
import { requireSession } from "@/lib/session";
import { getMyAccount } from "@/lib/actions/account";
import { AccountForm } from "./AccountForm";

export default async function ContaPage() {
  const session = await requireSession();
  const account = await getMyAccount();
  if (!account) return null;

  const backHref = session.user.role === "SUPER_ADMIN" ? "/admin/clientes" : "/admin";

  return (
    <div className="min-h-screen bg-neutral-50 p-4">
      <div className="mx-auto max-w-md">
        <Link href={backHref} className="mb-4 inline-block text-sm text-neutral-500">
          ← Voltar
        </Link>
        <h1 className="mb-4 text-lg font-semibold text-neutral-900">Minha conta</h1>
        <AccountForm initialName={account.name} initialEmail={account.email} />
      </div>
    </div>
  );
}
