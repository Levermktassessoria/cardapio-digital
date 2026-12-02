import Link from "next/link";
import { requireSession, requireRestaurantSession } from "@/lib/session";
import { listSwitchableRestaurants } from "@/lib/actions/account";
import { SignOutButton } from "./SignOutButton";
import { RestaurantSwitcher } from "@/components/RestaurantSwitcher";

const BASE_NAV = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/pedidos", label: "Pedidos" },
  { href: "/admin/cardapio", label: "Cardápio" },
  { href: "/admin/promocoes", label: "Promoções" },
  { href: "/admin/mesas", label: "Mesas / QR codes" },
  { href: "/admin/avaliacoes", label: "Avaliações" },
  { href: "/admin/configuracoes", label: "Configurações" },
  { href: "/admin/conta", label: "Minha conta" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const baseSession = await requireSession();
  const isSuperAdmin = baseSession.user.role === "SUPER_ADMIN";
  const NAV = isSuperAdmin
    ? [...BASE_NAV, { href: "/admin/historico", label: "Histórico" }]
    : BASE_NAV;

  let headerTitle: React.ReactNode;
  let email: string;
  let restaurantSwitcherOrPicker: React.ReactNode;
  let kitchenScreens: { href: string; label: string }[] = [];

  if (isSuperAdmin) {
    email = baseSession.user.email!;
    headerTitle = <p className="font-semibold">Super admin</p>;
    restaurantSwitcherOrPicker = (
      <p className="text-xs text-neutral-500">
        Vendo: {baseSession.user.restaurantName ?? "todos os clientes"} — busque um cliente na
        página pra trocar
      </p>
    );
    if (baseSession.user.restaurantSlug) {
      kitchenScreens = [
        { href: `/r/${baseSession.user.restaurantSlug}/cozinha`, label: "🍳 Tela da cozinha" },
        { href: `/r/${baseSession.user.restaurantSlug}/balcao`, label: "🛎️ Tela do balcão" },
      ];
    }
  } else {
    const session = await requireRestaurantSession();
    email = session.user.email!;
    headerTitle = <p className="font-semibold">{session.user.restaurantName}</p>;
    const restaurants = await listSwitchableRestaurants();
    restaurantSwitcherOrPicker = (
      <RestaurantSwitcher currentRestaurantId={session.user.restaurantId} restaurants={restaurants} />
    );
    kitchenScreens = [
      { href: `/r/${session.user.restaurantSlug}/cozinha`, label: "🍳 Tela da cozinha" },
      { href: `/r/${session.user.restaurantSlug}/balcao`, label: "🛎️ Tela do balcão" },
    ];
  }

  return (
    <div className="min-h-screen bg-neutral-50">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b bg-white px-4 py-3">
        <div>
          {headerTitle}
          <div className="mt-1 flex items-center gap-2">{restaurantSwitcherOrPicker}</div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-neutral-500">{email}</span>
          <SignOutButton />
        </div>
      </header>
      <nav className="flex overflow-x-auto border-b bg-white md:hidden">
        {NAV.map((item) => (
          <Link key={item.href} href={item.href} className="shrink-0 px-3 py-2 text-sm text-neutral-700">
            {item.label}
          </Link>
        ))}
        {kitchenScreens.map((item) => (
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
          {kitchenScreens.length > 0 && (
            <>
              <p className="mb-1 mt-4 px-3 text-xs font-medium uppercase text-neutral-400">
                Telas pra deixar abertas
              </p>
              {kitchenScreens.map((item) => (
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
            </>
          )}
        </nav>
        <main className="flex-1 p-4">{children}</main>
      </div>
    </div>
  );
}
