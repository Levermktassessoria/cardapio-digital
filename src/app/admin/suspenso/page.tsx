import { requireSession } from "@/lib/session";
import { SignOutButton } from "../(protected)/SignOutButton";

export default async function SuspensoPage() {
  await requireSession();

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-8 text-center">
      <h1 className="text-xl font-semibold text-neutral-900">Acesso pausado</h1>
      <p className="max-w-md text-neutral-600">
        O acesso a este restaurante está temporariamente pausado. Fale com a agência pra
        regularizar e voltar a usar o sistema.
      </p>
      <SignOutButton />
    </div>
  );
}
