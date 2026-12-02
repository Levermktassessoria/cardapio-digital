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

// Pra ações/rotas que pertencem a UM restaurante (cardápio, pedidos, mesas,
// etc.) — super admin não tem restaurantId, então não pode chegar aqui.
// Confere o status no banco (não confia só no JWT) pra um cliente pausado
// pelo super admin perder o acesso na hora, sem esperar relogar.
export async function requireRestaurantSession() {
  const session = await requireSession();
  if (!session.user.restaurantId) redirect("/admin/clientes");

  const restaurant = await prisma.restaurant.findUnique({
    where: { id: session.user.restaurantId },
    select: { isActive: true },
  });
  if (!restaurant || !restaurant.isActive) redirect("/admin/suspenso");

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
