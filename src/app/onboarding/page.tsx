import { OnboardingForm } from "./OnboardingForm";

export default function OnboardingPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-neutral-100 p-4">
      <div className="w-full max-w-md">
        <h1 className="mb-1 text-center text-xl font-semibold">Criar acesso de super admin</h1>
        <p className="mb-6 text-center text-sm text-neutral-500">
          Só a agência tem acesso a esta página. Depois de criado, entre por{" "}
          <span className="font-medium">/admin/login</span> — os clientes são cadastrados por lá.
        </p>
        <OnboardingForm />
      </div>
    </div>
  );
}
