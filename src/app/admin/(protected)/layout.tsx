import Link from "next/link";
import { requireSession } from "@/lib/session";
import { SignOutButton } from "./SignOutButton";

const NAV = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/cardapio", label: "Cardápio" },
  { href: "/admin/promocoes", label: "Promoções" },
  { href: "/admin/mesas", label: "Mesas / QR codes" },
  { href: "/admin/avaliacoes", label: "Avaliações" },
  { href: "/admin/configuracoes", label: "Configurações" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await requireSession();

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
        </nav>
        <main className="flex-1 p-4">{children}</main>
      </div>
    </div>
  );
}
