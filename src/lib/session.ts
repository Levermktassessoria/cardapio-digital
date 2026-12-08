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
  | "configuracoes";

export const FEATURES: Feature[] = [
  "dashboard",
  "pedidos",
  "cardapio",
  "ambientes",
  "promocoes",
  "mesas",
  "avaliacoes",
  "configuracoes",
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

// isActive só é checado pra STAFF — desativar um funcionário precisa valer
// na hora (até numa aba já aberta), não só bloquear o próximo login.
async function isStaffStillActive(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { isActive: true } });
  return !!user?.isActive;
}

// Pra Server Components (páginas) — redireciona se não tiver nem "ver".
export async function requireFeaturePage(feature: Feature) {
  const session = await requireRestaurantSession();
  if (session.user.role === "OWNER" || session.user.role === "SUPER_ADMIN") return session;

  if (!(await isStaffStillActive(session.user.id))) redirect("/admin/login");
  const { canView, canEdit } = await getStaffPermission(session.user.cargoId, feature);
  if (!canView && !canEdit) redirect("/admin");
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
