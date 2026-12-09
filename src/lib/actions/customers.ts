"use server";

import { prisma } from "@/lib/prisma";
import { requireFeatureAction } from "@/lib/session";

// Base de clientes do takeaway — sempre isolada por restaurante, mesmo
// quando o mesmo dono tem várias unidades (nunca uma lista compartilhada).
export async function listCustomers() {
  const session = await requireFeatureAction("encomendas", "view");
  const customers = await prisma.customer.findMany({
    where: { restaurantId: session.user.restaurantId },
    include: {
      _count: { select: { orders: true } },
      orders: { orderBy: { createdAt: "desc" }, take: 1, select: { createdAt: true } },
    },
    orderBy: { createdAt: "desc" },
  });
  return customers.map((c) => ({
    id: c.id,
    name: c.name,
    phone: c.phone,
    email: c.email,
    orderCount: c._count.orders,
    lastOrderAt: c.orders[0]?.createdAt ?? null,
  }));
}

export async function getCustomerWithOrders(customerId: string) {
  const session = await requireFeatureAction("encomendas", "view");
  return prisma.customer.findFirst({
    where: { id: customerId, restaurantId: session.user.restaurantId },
    include: {
      orders: {
        orderBy: { createdAt: "desc" },
        include: { items: true },
      },
    },
  });
}
