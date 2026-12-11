import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { OrderTrackingView } from "./OrderTrackingView";

export const dynamic = "force-dynamic";

export default async function PedidoTrackingPage({
  params,
}: {
  params: { slug: string; orderId: string };
}) {
  const restaurant = await prisma.restaurant.findUnique({
    where: { slug: params.slug },
    select: { id: true, slug: true, name: true, brandColor: true, waitingBackgroundColor: true, waitingButtonColor: true },
  });
  if (!restaurant) notFound();

  const order = await prisma.order.findFirst({
    where: { id: params.orderId, restaurantId: restaurant.id, orderType: "TAKEAWAY" },
    include: { items: { include: { modifiers: true } }, customer: true },
  });
  if (!order) notFound();

  return (
    <OrderTrackingView
      restaurantSlug={restaurant.slug}
      restaurantName={restaurant.name}
      brandColor={restaurant.brandColor}
      waitingBackgroundColor={restaurant.waitingBackgroundColor}
      waitingButtonColor={restaurant.waitingButtonColor}
      initialOrder={{
        id: order.id,
        status: order.status,
        totalCents: order.totalCents,
        pickupAt: order.pickupAt!.toISOString(),
        items: order.items.map((i) => ({
          id: i.id,
          nameSnapshot: i.nameSnapshot,
          quantity: i.quantity,
          modifiers: i.modifiers.map((m) => ({ nameSnapshot: m.nameSnapshot })),
        })),
        customer: order.customer ? { name: order.customer.name } : null,
      }}
    />
  );
}
