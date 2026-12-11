"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireFeatureAction } from "@/lib/session";
import { logAudit } from "@/lib/audit";

// Único consumidor é a página "Boas-vindas", que fica dentro do menu
// Cardápio (não Configurações) — por isso checa permissão de "cardapio".
function revalidateWelcomePaths() {
  revalidatePath("/admin/cardapio/boas-vindas");
  revalidatePath("/admin/mesas");
  revalidatePath("/admin/mesas/qr-codes");
  revalidatePath("/admin/mesas-imprimir");
  revalidatePath("/admin/configuracoes");
}

export async function updateWelcomePage(data: {
  welcomePageEnabled: boolean;
  welcomeTitle: string;
  welcomeTextColor: string;
  welcomeLogoSize: number;
  welcomeBackgroundType: "COLOR" | "IMAGE";
  welcomeBackgroundColor: string;
  welcomeMenuButtonText: string;
  welcomeReviewButtonText: string;
  welcomeInstagramUrl: string;
  welcomeInstagramButtonText: string;
  googleReviewUrl: string;
  welcomeWifiEnabled: boolean;
  welcomeWifiButtonText: string;
  welcomeWifiPassword: string;
  welcomeOrderEnabled: boolean;
  welcomeOrderButtonText: string;
  waitingBackgroundColor: string;
  waitingButtonColor: string;
}) {
  const session = await requireFeatureAction("cardapio", "edit");
  await prisma.restaurant.update({
    where: { id: session.user.restaurantId },
    data: {
      welcomePageEnabled: data.welcomePageEnabled,
      welcomeTitle: data.welcomeTitle.trim() || null,
      welcomeTextColor: data.welcomeTextColor || "#ffffff",
      welcomeLogoSize: Math.min(200, Math.max(40, Math.round(data.welcomeLogoSize) || 96)),
      welcomeBackgroundType: data.welcomeBackgroundType,
      welcomeBackgroundColor: data.welcomeBackgroundColor || null,
      welcomeMenuButtonText: data.welcomeMenuButtonText.trim() || "Ver cardápio",
      welcomeReviewButtonText: data.welcomeReviewButtonText.trim() || "Avaliar",
      welcomeInstagramUrl: data.welcomeInstagramUrl.trim() || null,
      welcomeInstagramButtonText: data.welcomeInstagramButtonText.trim() || "Seguir no Instagram",
      googleReviewUrl: data.googleReviewUrl.trim() || null,
      welcomeWifiEnabled: data.welcomeWifiEnabled,
      welcomeWifiButtonText: data.welcomeWifiButtonText.trim() || "Wi-Fi",
      welcomeWifiPassword: data.welcomeWifiPassword.trim() || null,
      welcomeOrderEnabled: data.welcomeOrderEnabled,
      welcomeOrderButtonText: data.welcomeOrderButtonText.trim() || "Pedir aqui",
      waitingBackgroundColor: data.waitingBackgroundColor || null,
      waitingButtonColor: data.waitingButtonColor || "#ffffff",
    },
  });
  await logAudit({
    actorEmail: session.user.email!,
    actorRole: session.user.role,
    action: "welcome_page.update",
    targetType: "Restaurant",
    targetId: session.user.restaurantId,
  });
  revalidateWelcomePaths();
  revalidatePath(`/r/${session.user.restaurantSlug}/boas-vindas`);
}

export async function setWelcomeLogo(url: string | null) {
  const session = await requireFeatureAction("cardapio", "edit");
  await prisma.restaurant.update({
    where: { id: session.user.restaurantId },
    data: { logoUrl: url },
  });
  revalidateWelcomePaths();
}

export async function setWelcomeBackgroundImage(url: string | null) {
  const session = await requireFeatureAction("cardapio", "edit");
  await prisma.restaurant.update({
    where: { id: session.user.restaurantId },
    data: { welcomeBackgroundImageUrl: url },
  });
  revalidateWelcomePaths();
}
