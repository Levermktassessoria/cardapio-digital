import Link from "next/link";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/session";
import { SignOutButton } from "./SignOutButton";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await requireSession();
  if (session.user.role === "SUPER_ADMIN") redirect("/admin/clientes");
  const slug = session.user.restaurantSlug;

  const NAV = [
    { href: "/admin", label: "Dashboard" },
    { href: "/admin/pedidos", label: "Pedidos" },
    { href: "/admin/cardapio", label: "Cardápio" },
    { href: "/admin/promocoes", label: "Promoções" },
    { href: "/admin/mesas", label: "Mesas / QR codes" },
    { href: "/admin/avaliacoes", label: "Avaliações" },
    { href: "/admin/configuracoes", label: "Configurações" },
  ];

  const SCREENS = [
    { href: `/r/${slug}/cozinha`, label: "🍳 Tela da cozinha" },
    { href: `/r/${slug}/balcao`, label: "🛎️ Tela do balcão" },
  ];

  return (
    <div className="min-h-screen bg-neutral-50">
      <header className="flex items-center justify-between border-b bg-white px-4 py-3">
        <div>
          <p className="font-semibold">{session.user.restaurantName}</p>
          <p className="text-xs text-neutral-500">{session.user.email}</p>
        </div>
        <SignOutButton />
      </header>
      <nav className="flex overflow-x-auto border-b bg-white md:hidden">
        {NAV.map((item) => (
          <Link key={item.href} href={item.href} className="shrink-0 px-3 py-2 text-sm text-neutral-700">
            {item.label}
          </Link>
        ))}
        {SCREENS.map((item) => (
          <a
            key={item.href}
            href={item.href}
            target="_blank"
            rel="noreferrer"
            className="shrink-0 px-3 py-2 text-sm text-neutral-700"
          >
            {item.label}
          </a>
        ))}
      </nav>
      <div className="flex">
        <nav className="hidden w-48 shrink-0 border-r bg-white p-3 md:block">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="block rounded-lg px-3 py-2 text-sm text-neutral-700 hover:bg-neutral-100"
            >
              {item.label}
            </Link>
          ))}
          <p className="mb-1 mt-4 px-3 text-xs font-medium uppercase text-neutral-400">
            Telas pra deixar abertas
          </p>
          {SCREENS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              target="_blank"
              rel="noreferrer"
              className="block rounded-lg px-3 py-2 text-sm text-neutral-700 hover:bg-neutral-100"
            >
              {item.label}
            </a>
          ))}
        </nav>
        <main className="flex-1 p-4">{children}</main>
      </div>
    </div>
  );
}
