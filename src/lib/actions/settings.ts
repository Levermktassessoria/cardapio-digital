"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireRestaurantSession } from "@/lib/session";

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
  revalidatePath("/admin/configuracoes");
}
