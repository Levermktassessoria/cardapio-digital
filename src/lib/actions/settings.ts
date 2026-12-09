"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireFeatureAction } from "@/lib/session";
import { logAudit } from "@/lib/audit";

export async function updateSettings(data: {
  name: string;
  brandColor: string;
  timezone: string;
  metaPixelId: string;
  gaMeasurementId: string;
  googleReviewUrl: string;
  address: string;
  openingHoursText: string;
}) {
  const session = await requireFeatureAction("configuracoes", "edit");
  await prisma.restaurant.update({
    where: { id: session.user.restaurantId },
    data: {
      name: data.name,
      brandColor: data.brandColor,
      timezone: data.timezone || "Europe/Lisbon",
      metaPixelId: data.metaPixelId || null,
      gaMeasurementId: data.gaMeasurementId || null,
      googleReviewUrl: data.googleReviewUrl || null,
      address: data.address || null,
      openingHoursText: data.openingHoursText || null,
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
