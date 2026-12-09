import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function requireSession() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/admin/login");
  return session;
}

export async function requireSuperAdmin() {
  const session = await requireSession();
  if (session.user.role !== "SUPER_ADMIN") redirect("/admin");
  return session;
}

// Só pra dono/staff — super admin nunca passa por aqui (ele não tem um
// restaurante "fixo", ver getRestaurantFilter). Confere o status no banco
// (não confia só no JWT) pra um cliente pausado perder o acesso na hora, sem
// esperar relogar.
export async function requireRestaurantSession() {
  const session = await requireSession();
  if (!session.user.restaurantId) redirect("/admin");

  const restaurant = await prisma.restaurant.findUnique({
    where: { id: session.user.restaurantId },
    select: { isActive: true, client: { select: { isActive: true } } },
  });
  const active = !!restaurant && restaurant.isActive && restaurant.client.isActive;
  if (!active) redirect("/admin/suspenso");

  return {
    ...session,
    user: {
      ...session.user,
      restaurantId: session.user.restaurantId,
      restaurantSlug: session.user.restaurantSlug as string,
      restaurantName: session.user.restaurantName as string,
    },
  };
}

export type RestaurantFilter =
  | { session: Awaited<ReturnType<typeof requireSession>>; restaurantId: null }
  | {
      session: Awaited<ReturnType<typeof requireSession>>;
      restaurantId: string;
      restaurantSlug: string;
      restaurantName: string;
    };

// Usado pelas páginas de cardápio/pedidos/dashboard/etc. Pra dono/staff
// sempre volta com um restaurante (ou redireciona se pausado). Pra super
// admin, volta `restaurantId: null` quando ele ainda não buscou/escolheu um
// cliente no seletor do topo — cada página decide o que mostrar nesse caso
// (visão agregada de todos, ou um aviso pra escolher um cliente).
export async function getRestaurantFilter(): Promise<RestaurantFilter> {
  const session = await requireSession();

  if (session.user.role === "SUPER_ADMIN") {
    if (!session.user.restaurantId) return { session, restaurantId: null };
    return {
      session,
      restaurantId: session.user.restaurantId,
      restaurantSlug: session.user.restaurantSlug as string,
      restaurantName: session.user.restaurantName as string,
    };
  }

  const full = await requireRestaurantSession();
  return {
    session: full,
    restaurantId: full.user.restaurantId,
    restaurantSlug: full.user.restaurantSlug,
    restaurantName: full.user.restaurantName,
  };
}

// Uma permissão por item do menu do admin, não por sub-página (ex.: tudo
// que fica dentro de "Cardápio" é uma permissão só).
export type Feature =
  | "dashboard"
  | "pedidos"
  | "cardapio"
  | "ambientes"
  | "promocoes"
  | "mesas"
  | "avaliacoes"
  | "configuracoes"
  | "encomendas";

export const FEATURES: Feature[] = [
  "dashboard",
  "pedidos",
  "cardapio",
  "ambientes",
  "promocoes",
  "mesas",
  "avaliacoes",
  "configuracoes",
  "encomendas",
];

// Fechado por padrão: sem cargo, cargo apagado, ou sem linha de permissão
// pra essa funcionalidade = sem acesso nenhum. Busca sempre fresco no banco
// (só o cargoId fica no token, nunca a permissão em si) — igual
// requireRestaurantSession() já re-checa isActive direto no banco em vez de
// confiar só no JWT.
async function getStaffPermission(cargoId: string | null, feature: Feature) {
  if (!cargoId) return { canView: false, canEdit: false };
  const perm = await prisma.cargoPermission.findUnique({
    where: { cargoId_feature: { cargoId, feature } },
  });
  return { canView: perm?.canView ?? false, canEdit: perm?.canEdit ?? false };
}

// Pro filtro do menu lateral — uma query só pras 8 permissões, em vez de
// uma por item do menu.
export async function getAllStaffPermissions(
  cargoId: string | null
): Promise<Record<Feature, { canView: boolean; canEdit: boolean }>> {
  const empty = Object.fromEntries(FEATURES.map((f) => [f, { canView: false, canEdit: false }])) as Record<
    Feature,
    { canView: boolean; canEdit: boolean }
  >;
  if (!cargoId) return empty;

  const perms = await prisma.cargoPermission.findMany({ where: { cargoId } });
  for (const perm of perms) {
    empty[perm.feature as Feature] = { canView: perm.canView, canEdit: perm.canEdit };
  }
  return empty;
}

// isActive só é checado pra STAFF — desativar um funcionário precisa valer
// na hora (até numa aba já aberta), não só bloquear o próximo login.
async function isStaffStillActive(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { isActive: true } });
  return !!user?.isActive;
}

// Pra Server Components (páginas) — redireciona se não tiver nem "ver".
// `fallback` é só pra página do Dashboard (ver dashboard/page.tsx): como
// ela já é o destino padrão de "sem permissão" das outras páginas, usar
// esse mesmo destino nela criaria um loop de redirecionamento infinito —
// por isso ela passa "/admin/conta" (sempre acessível, autoatendimento).
export async function requireFeaturePage(feature: Feature, fallback = "/admin") {
  const session = await requireRestaurantSession();
  if (session.user.role === "OWNER" || session.user.role === "SUPER_ADMIN") return session;

  if (!(await isStaffStillActive(session.user.id))) redirect("/admin/login");
  const { canView, canEdit } = await getStaffPermission(session.user.cargoId, feature);
  if (!canView && !canEdit) redirect(fallback);
  return session;
}

// Pra server actions — lança um Error comum (mesmo padrão já usado em
// menu.ts etc.) em vez de redirecionar, pra aparecer como mensagem de erro
// na tela em vez de navegação.
export async function requireFeatureAction(feature: Feature, level: "view" | "edit") {
  const session = await requireRestaurantSession();
  if (session.user.role === "OWNER" || session.user.role === "SUPER_ADMIN") return session;

  if (!(await isStaffStillActive(session.user.id))) throw new Error("Essa conta foi desativada.");
  const { canView, canEdit } = await getStaffPermission(session.user.cargoId, feature);
  const allowed = level === "edit" ? canEdit : canView || canEdit;
  if (!allowed) throw new Error("Você não tem permissão pra essa ação.");
  return session;
}

// Só pra gerir cargos/funcionários — nunca delegável a um cargo (um
// funcionário nunca pode ganhar permissão de criar outros cargos). Aceita
// OWNER e SUPER_ADMIN (a agência "entrando como" um cliente já tem acesso
// equivalente a dono em tudo mais).
export async function requireOwnerSession() {
  const session = await requireRestaurantSession();
  if (session.user.role === "STAFF") redirect("/admin");
  return session;
}

// Backstop pras 5 rotas compartilhadas de pedidos/mesas (sem login por
// design — usadas pelo cliente final E pela tela de cozinha/balcão, que
// também não tem login). A checagem de verdade é se o link "Tela:
// Cozinha/Balcão" aparece no menu (precisa "editar" em pedidos OU mesas,
// ver layout.tsx) — isso aqui só cobre alguém com sessão de STAFF tentando
// chamar a rota direto sem passar por esse link. Sessão anônima (cliente,
// tablet nunca logado) ou OWNER/SUPER_ADMIN seguem exatamente como hoje.
export async function checkStaffOrderAccess(): Promise<boolean> {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "STAFF") return true;
  if (!(await isStaffStillActive(session.user.id))) return false;
  const perms = await getAllStaffPermissions(session.user.cargoId);
  return perms.pedidos.canEdit || perms.mesas.canEdit;
}

// Versão genérica do mesmo espírito de checkStaffOrderAccess, pra rotas
// autenticadas (não públicas) que precisam só de "esse login pode VER essa
// Feature" sem redirecionar/lançar erro — ex.: o sino de notificações, que
// quer simplesmente omitir um aviso em vez de quebrar a página. Sessão
// anônima nunca passa aqui (diferente de checkStaffOrderAccess, que é
// pensado pras rotas públicas de pedido/mesa).
export async function checkFeatureViewAccess(feature: Feature): Promise<boolean> {
  const session = await getServerSession(authOptions);
  if (!session) return false;
  if (session.user.role === "OWNER" || session.user.role === "SUPER_ADMIN") return true;
  if (session.user.role !== "STAFF") return false;
  if (!(await isStaffStillActive(session.user.id))) return false;
  const perms = await getAllStaffPermissions(session.user.cargoId);
  const perm = perms[feature];
  return perm.canView || perm.canEdit;
}
