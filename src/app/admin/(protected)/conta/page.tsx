import { getMyAccount } from "@/lib/actions/account";
import { AccountForm } from "./AccountForm";

export default async function ContaPage() {
  const account = await getMyAccount();
  if (!account) return null;

  return (
    <div className="max-w-md">
      <h1 className="mb-4 text-lg font-semibold text-neutral-900">Minha conta</h1>
      <AccountForm initialName={account.name} initialEmail={account.email} />
    </div>
  );
}
