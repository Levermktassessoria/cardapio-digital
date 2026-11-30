"use server";

import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";

export type OnboardingResult =
  | { ok: true; slug: string; menuUrl: string; kitchenUrl: string; loginUrl: string }
  | { ok: false; error: string };

function slugify(input: string) {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export async function createRestaurantTenant(data: {
  agencySecret: string;
  restaurantName: string;
  ownerEmail: string;
  ownerPassword: string;
}): Promise<OnboardingResult> {
  if (!process.env.AGENCY_SECRET || data.agencySecret !== process.env.AGENCY_SECRET) {
    return { ok: false, error: "Senha da agência incorreta." };
  }
  if (data.restaurantName.trim().length < 2) {
    return { ok: false, error: "Nome do restaurante inválido." };
  }
  if (data.ownerPassword.trim().length < 6) {
    return { ok: false, error: "A password do dono precisa ter pelo menos 6 caracteres." };
  }

  const existingUser = await prisma.user.findUnique({ where: { email: data.ownerEmail } });
  if (existingUser) {
    return { ok: false, error: "Já existe uma conta com este email." };
  }

  const base = slugify(data.restaurantName);
  let slug = base;
  let suffix = 1;
  while (await prisma.restaurant.findUnique({ where: { slug } })) {
    slug = `${base}-${suffix++}`;
  }

  const restaurant = await prisma.restaurant.create({
    data: {
      slug,
      name: data.restaurantName.trim(),
      users: {
        create: {
          email: data.ownerEmail.trim().toLowerCase(),
          passwordHash: await bcrypt.hash(data.ownerPassword, 10),
          name: data.restaurantName.trim(),
          role: "OWNER",
        },
      },
    },
  });

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  return {
    ok: true,
    slug: restaurant.slug,
    menuUrl: `${siteUrl}/r/${restaurant.slug}/m/[codigo-da-mesa]`,
    kitchenUrl: `${siteUrl}/r/${restaurant.slug}/cozinha`,
    loginUrl: `${siteUrl}/admin/login`,
  };
}
