import Link from "next/link";

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-8 text-center">
      <h1 className="text-2xl font-semibold">Cardápio Digital</h1>
      <p className="max-w-md text-neutral-600">
        Cardápio por QR code na mesa, com pedidos direto pra cozinha e balcão. Cada restaurante
        acessa o seu cardápio e painel através de um link próprio.
      </p>
      <Link href="/admin/login" className="rounded-lg bg-neutral-900 px-4 py-2 text-white">
        Entrar no painel
      </Link>
    </div>
  );
}
