"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireRestaurantSession } from "@/lib/session";
import { logAudit } from "@/lib/audit";

export async function updateSettings(data: {
  name: string;
  brandColor: string;
  timezone: string;
  metaPixelId: string;
  gaMeasurementId: string;
  googleReviewUrl: string;
}) {
  const session = await requireRestaurantSession();
  await prisma.restaurant.update({
    where: { id: session.user.restaurantId },
    data: {
      name: data.name,
      brandColor: data.brandColor,
      timezone: data.timezone || "Europe/Lisbon",
      metaPixelId: data.metaPixelId || null,
      gaMeasurementId: data.gaMeasurementId || null,
      googleReviewUrl: data.googleReviewUrl || null,
    },
  });
  await logAudit({
    actorEmail: session.user.email!,
    actorRole: session.user.role,
    action: "settings.update",
    targetType: "Restaurant",
    targetId: session.user.restaurantId,
    details: data.name,
  });
  revalidatePath("/admin/configuracoes");
}
