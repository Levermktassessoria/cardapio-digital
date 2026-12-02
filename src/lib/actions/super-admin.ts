"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/session";

function slugify(input: string) {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export async function listRestaurants() {
  await requireSuperAdmin();
  const restaurants = await prisma.restaurant.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      users: { select: { email: true }, where: { role: "OWNER" } },
      _count: { select: { orders: true } },
    },
  });
  return restaurants.map((r) => ({
    id: r.id,
    slug: r.slug,
    name: r.name,
    createdAt: r.createdAt,
    isActive: r.isActive,
    ownerEmail: r.users[0]?.email ?? null,
    orderCount: r._count.orders,
  }));
}

export async function setRestaurantActive(restaurantId: string, isActive: boolean) {
  await requireSuperAdmin();
  await prisma.restaurant.update({ where: { id: restaurantId }, data: { isActive } });
  revalidatePath("/admin/clientes");
}

export type CreateClientResult =
  | { ok: true; slug: string; menuUrl: string; kitchenUrl: string; loginUrl: string }
  | { ok: false; error: string };

export async function createRestaurantTenant(data: {
  restaurantName: string;
  ownerEmail: string;
  ownerPassword: string;
}): Promise<CreateClientResult> {
  await requireSuperAdmin();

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
