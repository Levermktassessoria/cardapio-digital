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
