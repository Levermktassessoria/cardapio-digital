import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireSession, requireRestaurantSession } from "@/lib/session";
import { listSwitchableRestaurants } from "@/lib/actions/account";
import { SignOutButton } from "./SignOutButton";
import { NotificationBell } from "./NotificationBell";
import { RestaurantSwitcher } from "@/components/RestaurantSwitcher";
import { ClientRestaurantPicker } from "@/components/ClientRestaurantPicker";
import { PermissionErrorToast } from "@/components/PermissionErrorToast";
import { AdminSidebarNavItem } from "./AdminSidebarNavItem";

const BASE_NAV: { href: string; label: string; children?: { href: string; label: string }[] }[] = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/pedidos", label: "Pedidos" },
  {
    href: "/admin/cardapio",
    label: "Cardápio",
    children: [
      { href: "/admin/cardapio", label: "Gerir cardápio" },
      { href: "/admin/cardapio/boas-vindas", label: "Boas-vindas" },
      { href: "/admin/cardapio/modelos", label: "Central de modelos" },
      { href: "/admin/cardapio/pedido-manual", label: "Fazer pedido manualmente" },
      { href: "/admin/cardapio/importar-pdf", label: "Importar cardápio (PDF)" },
    ],
  },
  { href: "/admin/ambientes", label: "Ambientes" },
  { href: "/admin/promocoes", label: "Promoções" },
  {
    href: "/admin/mesas",
    label: "Mesas",
    children: [
      { href: "/admin/mesas", label: "Planta" },
      { href: "/admin/mesas/qr-codes", label: "QR codes" },
    ],
  },
  { href: "/admin/avaliacoes", label: "Avaliações" },
  { href: "/admin/configuracoes", label: "Configurações" },
  { href: "/admin/conta", label: "Minha conta" },
];

const ENV_ICON: Record<string, string> = {
  cozinha: "🍳",
  balcao: "🛎️",
};

async function environmentScreens(restaurantSlug: string, restaurantId: string) {
  const environments = await prisma.environment.findMany({
    where: { restaurantId },
    orderBy: { order: "asc" },
    select: { slug: true, name: true },
  });
  return environments.map((env) => ({
    href: `/r/${restaurantSlug}/${env.slug}`,
    label: `${ENV_ICON[env.slug] ?? "📺"} Tela: ${env.name}`,
  }));
}

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const baseSession = await requireSession();
  const isSuperAdmin = baseSession.user.role === "SUPER_ADMIN";
  const isStaff = baseSession.user.role === "STAFF";
  // Gerir cargos/funcionários nunca é delegável a um cargo — dono e agência
  // sempre veem, funcionário nunca (mesmo critério que "Histórico" só
  // aparece pro super admin).
  const NAV = [
    ...BASE_NAV,
    ...(isStaff ? [] : [{ href: "/admin/equipe", label: "Equipe" }]),
    ...(isSuperAdmin ? [{ href: "/admin/historico", label: "Histórico" }] : []),
  ];

  let headerTitle: React.ReactNode;
  let email: string;
  let restaurantSwitcherOrPicker: React.ReactNode;
  let kitchenScreens: { href: string; label: string }[] = [];
  let bellRestaurantId: string | undefined;

  if (isSuperAdmin) {
    email = baseSession.user.email!;
    headerTitle = <p className="font-semibold">Super admin</p>;
    restaurantSwitcherOrPicker = (
      <ClientRestaurantPicker currentRestaurantName={baseSession.user.restaurantName} />
    );
    if (baseSession.user.restaurantSlug && baseSession.user.restaurantId) {
      kitchenScreens = await environmentScreens(baseSession.user.restaurantSlug, baseSession.user.restaurantId);
      bellRestaurantId = baseSession.user.restaurantId;
    }
  } else {
    const session = await requireRestaurantSession();
    email = session.user.email!;
    headerTitle = <p className="font-semibold">{session.user.restaurantName}</p>;
    const restaurants = await listSwitchableRestaurants();
    restaurantSwitcherOrPicker = (
      <RestaurantSwitcher currentRestaurantId={session.user.restaurantId} restaurants={restaurants} />
    );
    kitchenScreens = await environmentScreens(session.user.restaurantSlug, session.user.restaurantId);
    bellRestaurantId = session.user.restaurantId;
  }

  return (
    <div className="min-h-screen bg-neutral-50">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b bg-white px-4 py-3">
        <div>
          {headerTitle}
          <div className="mt-1 flex items-center gap-2">{restaurantSwitcherOrPicker}</div>
        </div>
        <div className="flex items-center gap-3">
          {bellRestaurantId && <NotificationBell restaurantId={bellRestaurantId} />}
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
        {NAV.flatMap((item) => (item.children ?? []).filter((c) => c.href !== item.href)).map((child) => (
          <Link key={child.href} href={child.href} className="shrink-0 px-3 py-2 text-sm text-neutral-500">
            ↳ {child.label}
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
            <AdminSidebarNavItem key={item.href} item={item} />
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
        <main className="min-w-0 flex-1 p-4">{children}</main>
      </div>
      <PermissionErrorToast />
    </div>
  );
}
