import { OnboardingForm } from "./OnboardingForm";

export default function OnboardingPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-neutral-100 p-4">
      <div className="w-full max-w-md">
        <h1 className="mb-1 text-center text-xl font-semibold">Cadastrar cliente novo</h1>
        <p className="mb-6 text-center text-sm text-neutral-500">
          Só a agência tem acesso a esta página.
        </p>
        <OnboardingForm />
      </div>
    </div>
  );
}
