import Link from "next/link";
import {
  LayoutDashboard,
  ClipboardList,
  UtensilsCrossed,
  Package,
  Tag,
  Grid3x3,
  ShoppingBag,
  Star,
  Settings,
  UserCircle,
  Users,
  History,
  type LucideIcon,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSession, requireRestaurantSession, getAllStaffPermissions, type Feature } from "@/lib/session";
import { listSwitchableRestaurants } from "@/lib/actions/account";
import { SignOutButton } from "./SignOutButton";
import { NotificationBell } from "./NotificationBell";
import { RestaurantSwitcher } from "@/components/RestaurantSwitcher";
import { ClientRestaurantPicker } from "@/components/ClientRestaurantPicker";
import { PermissionErrorToast } from "@/components/PermissionErrorToast";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AdminSidebarNavItem } from "./AdminSidebarNavItem";

// Um ícone por item de topo (lucide-react — nunca os ícones da referência
// do Behance, ver replica/design/recon-visual-sarie.md). Chave = href.
const NAV_ICON: Record<string, LucideIcon> = {
  "/admin": LayoutDashboard,
  "/admin/pedidos": ClipboardList,
  "/admin/cardapio": UtensilsCrossed,
  "/admin/ambientes": Package,
  "/admin/promocoes": Tag,
  "/admin/mesas": Grid3x3,
  "/admin/encomendas": ShoppingBag,
  "/admin/avaliacoes": Star,
  "/admin/configuracoes": Settings,
  "/admin/conta": UserCircle,
  "/admin/equipe": Users,
  "/admin/historico": History,
};

// `feature` ausente = sempre visível pra qualquer sessão autenticada
// (hoje só "Minha conta", autoatendimento, fora da matriz de cargos).
const BASE_NAV: {
  href: string;
  label: string;
  feature?: Feature;
  children?: { href: string; label: string }[];
}[] = [
  { href: "/admin", label: "Dashboard", feature: "dashboard" },
  { href: "/admin/pedidos", label: "Pedidos", feature: "pedidos" },
  {
    href: "/admin/cardapio",
    label: "Cardápio",
    feature: "cardapio",
    children: [
      { href: "/admin/cardapio", label: "Salão" },
      { href: "/admin/cardapio/takeaway", label: "Takeaway" },
      { href: "/admin/cardapio/rodizio", label: "Rodízio japonês" },
      // "Bolos personalizados" (construtor visual de confeitaria) — pausado
      // a pedido do usuário em 2026-12-11, não é prioridade agora. Rota e
      // toda a lógica continuam intactas (só tiradas do menu), pra retomar
      // depois sem refazer nada: ver plano salvo e memória do projeto.
      { href: "/admin/cardapio/boas-vindas", label: "Boas-vindas" },
      { href: "/admin/cardapio/modelos", label: "Central de modelos" },
      { href: "/admin/cardapio/pedido-manual", label: "Fazer pedido manualmente" },
      { href: "/admin/cardapio/importar-pdf", label: "Importar cardápio (PDF)" },
    ],
  },
  { href: "/admin/ambientes", label: "Ambientes", feature: "ambientes" },
  { href: "/admin/promocoes", label: "Promoções", feature: "promocoes" },
  {
    href: "/admin/mesas",
    label: "Mesas",
    feature: "mesas",
    children: [
      { href: "/admin/mesas", label: "Planta" },
      { href: "/admin/mesas/qr-codes", label: "QR codes" },
    ],
  },
  {
    href: "/admin/encomendas",
    label: "Encomendas",
    feature: "encomendas",
    children: [
      { href: "/admin/encomendas", label: "Pedidos para levar" },
      { href: "/admin/encomendas/horarios", label: "Horário de funcionamento" },
      { href: "/admin/encomendas/clientes", label: "Base de clientes" },
    ],
  },
  { href: "/admin/avaliacoes", label: "Avaliações", feature: "avaliacoes" },
  { href: "/admin/configuracoes", label: "Configurações", feature: "configuracoes" },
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

// Cardápios criados livremente pelo dono (kind "CUSTOM") aparecem como
// subpágina de "Cardápio", igual os ambientes já aparecem em "Telas pra
// deixar abertas" — só que esses entram direto nos children do item de nav.
async function customMenuScreens(restaurantId: string) {
  const menus = await prisma.menu.findMany({
    where: { restaurantId, kind: "CUSTOM" },
    orderBy: { order: "asc" },
    select: { id: true, name: true },
  });
  return menus.map((menu) => ({ href: `/admin/cardapio/${menu.id}`, label: menu.name }));
}

// Mesmo critério de customMenuScreens, só que pros níveis de Rodízio
// Japonês (kind "RODIZIO") — aparecem como subpágina de "Rodízio japonês".
async function rodizioTierScreens(restaurantId: string) {
  const menus = await prisma.menu.findMany({
    where: { restaurantId, kind: "RODIZIO" },
    orderBy: { order: "asc" },
    select: { id: true, name: true },
  });
  return menus.map((menu) => ({ href: `/admin/cardapio/rodizio/${menu.id}`, label: `↳ ${menu.name}` }));
}

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const baseSession = await requireSession();
  const isSuperAdmin = baseSession.user.role === "SUPER_ADMIN";
  const isStaff = baseSession.user.role === "STAFF";

  let headerTitle: React.ReactNode;
  let email: string;
  let restaurantSwitcherOrPicker: React.ReactNode;
  let kitchenScreens: { href: string; label: string }[] = [];
  let customMenus: { href: string; label: string }[] = [];
  let rodizioTiers: { href: string; label: string }[] = [];
  let bellRestaurantId: string | undefined;
  let staffPerms: Record<Feature, { canView: boolean; canEdit: boolean }> | null = null;

  if (isSuperAdmin) {
    email = baseSession.user.email!;
    headerTitle = <p className="font-semibold">Super admin</p>;
    restaurantSwitcherOrPicker = (
      <ClientRestaurantPicker currentRestaurantName={baseSession.user.restaurantName} />
    );
    if (baseSession.user.restaurantSlug && baseSession.user.restaurantId) {
      kitchenScreens = await environmentScreens(baseSession.user.restaurantSlug, baseSession.user.restaurantId);
      customMenus = await customMenuScreens(baseSession.user.restaurantId);
      rodizioTiers = await rodizioTierScreens(baseSession.user.restaurantId);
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
    customMenus = await customMenuScreens(session.user.restaurantId);
    rodizioTiers = await rodizioTierScreens(session.user.restaurantId);

    if (isStaff) {
      staffPerms = await getAllStaffPermissions(session.user.cargoId);
      // O link só aparece se o cargo tiver "editar" em Pedidos OU Mesas — a
      // própria tela de cozinha/balcão não distingue ver/editar por dentro,
      // então a permissão é sobre conseguir abrir a tela, não sobre cada
      // toque dela (ver nota em tables.ts/o backstop nas rotas de pedidos).
      if (staffPerms.pedidos.canEdit || staffPerms.mesas.canEdit) {
        kitchenScreens = await environmentScreens(session.user.restaurantSlug, session.user.restaurantId);
      }
      if (staffPerms.mesas.canView || staffPerms.mesas.canEdit) {
        bellRestaurantId = session.user.restaurantId;
      }
    } else {
      kitchenScreens = await environmentScreens(session.user.restaurantSlug, session.user.restaurantId);
      bellRestaurantId = session.user.restaurantId;
    }
  }

  // Gerir cargos/funcionários nunca é delegável a um cargo — dono e agência
  // sempre veem, funcionário nunca (mesmo critério que "Histórico" só
  // aparece pro super admin). Pra STAFF, cada item de BASE_NAV com `feature`
  // só aparece se o cargo tiver "ver" ou "editar" (editar já implica ver).
  const visibleBaseNav = staffPerms
    ? BASE_NAV.filter((item) => {
        if (!item.feature) return true;
        const perm = staffPerms![item.feature];
        return perm.canView || perm.canEdit;
      })
    : BASE_NAV;
  // Cardápios criados pelo dono (kind "CUSTOM") entram como mais um child
  // de "Cardápio", depois dos fixos — junto com o link pra criar um novo.
  const navWithCustomMenus = visibleBaseNav.map((item) => {
    if (item.href !== "/admin/cardapio") return item;
    // Níveis de rodízio entram logo depois do link fixo "Rodízio japonês",
    // igual os cardápios custom entram depois dos fixos — cada grupo perto
    // de onde é gerenciado.
    const children = (item.children ?? []).flatMap((child) =>
      child.href === "/admin/cardapio/rodizio" ? [child, ...rodizioTiers] : [child]
    );
    return {
      ...item,
      children: [...children, ...customMenus, { href: "/admin/cardapio/novo", label: "+ Novo cardápio" }],
    };
  });
  const NAV = [
    ...navWithCustomMenus,
    ...(isStaff ? [] : [{ href: "/admin/equipe", label: "Equipe" }]),
    ...(isSuperAdmin ? [{ href: "/admin/historico", label: "Histórico" }] : []),
  ];

  return (
    <div className="min-h-screen bg-bg">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface px-4 py-3">
        <div>
          {headerTitle}
          <div className="mt-1 flex items-center gap-2">{restaurantSwitcherOrPicker}</div>
        </div>
        <div className="flex items-center gap-3">
          <ThemeToggle />
          {bellRestaurantId && <NotificationBell restaurantId={bellRestaurantId} />}
          <span className="text-xs text-text-muted">{email}</span>
          <SignOutButton />
        </div>
      </header>
      <nav className="flex overflow-x-auto border-b border-border bg-surface md:hidden">
        {NAV.map((item) => (
          <Link key={item.href} href={item.href} className="shrink-0 px-3 py-2 text-sm text-text">
            {item.label}
          </Link>
        ))}
        {NAV.flatMap((item) => (item.children ?? []).filter((c) => c.href !== item.href)).map((child) => (
          <Link key={child.href} href={child.href} className="shrink-0 px-3 py-2 text-sm text-text-muted">
            ↳ {child.label}
          </Link>
        ))}
        {kitchenScreens.map((item) => (
          <a
            key={item.href}
            href={item.href}
            target="_blank"
            rel="noreferrer"
            className="shrink-0 px-3 py-2 text-sm text-text"
          >
            {item.label}
          </a>
        ))}
      </nav>
      <div className="flex">
        {/* Sidebar sempre escura nos dois modos (pedido explícito) — ver
            replica/design/components.md "Sidebar". */}
        <nav className="hidden w-56 shrink-0 bg-sidebar p-3 md:block">
          {NAV.map((item) => {
            const Icon = NAV_ICON[item.href];
            return (
              <AdminSidebarNavItem
                key={item.href}
                item={item}
                icon={Icon ? <Icon size={16} className="shrink-0" /> : undefined}
              />
            );
          })}
          {kitchenScreens.length > 0 && (
            <>
              <p className="mb-1 mt-4 px-3 text-xs font-medium uppercase text-sidebar-text-muted">
                Telas pra deixar abertas
              </p>
              {kitchenScreens.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  target="_blank"
                  rel="noreferrer"
                  className="block rounded-lg px-3 py-2 text-sm text-sidebar-text-muted hover:bg-white/10 hover:text-sidebar-text"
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
