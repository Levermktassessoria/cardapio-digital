"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/session";
import { logAudit } from "@/lib/audit";

function slugify(input: string) {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

async function uniqueSlug(base: string) {
  const root = slugify(base);
  let slug = root;
  let suffix = 1;
  while (await prisma.restaurant.findUnique({ where: { slug } })) {
    slug = `${root}-${suffix++}`;
  }
  return slug;
}

export async function listClients() {
  await requireSuperAdmin();
  const clients = await prisma.client.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      restaurants: {
        orderBy: { createdAt: "asc" },
        include: {
          users: { select: { email: true }, where: { role: "OWNER" } },
          _count: { select: { orders: true } },
        },
      },
    },
  });

  return clients.map((c) => ({
    id: c.id,
    name: c.name,
    isActive: c.isActive,
    createdAt: c.createdAt,
    restaurants: c.restaurants.map((r) => ({
      id: r.id,
      slug: r.slug,
      name: r.name,
      isActive: r.isActive,
      createdAt: r.createdAt,
      ownerEmail: r.users[0]?.email ?? null,
      orderCount: r._count.orders,
    })),
  }));
}

export async function setClientActive(clientId: string, isActive: boolean) {
  const session = await requireSuperAdmin();
  const client = await prisma.client.update({ where: { id: clientId }, data: { isActive } });
  await logAudit({
    actorEmail: session.user.email!,
    actorRole: "SUPER_ADMIN",
    action: isActive ? "client.reactivate" : "client.pause",
    targetType: "Client",
    targetId: clientId,
    details: client.name,
  });
  revalidatePath("/admin/clientes");
}

export async function setRestaurantActive(restaurantId: string, isActive: boolean) {
  const session = await requireSuperAdmin();
  const restaurant = await prisma.restaurant.update({ where: { id: restaurantId }, data: { isActive } });
  await logAudit({
    actorEmail: session.user.email!,
    actorRole: "SUPER_ADMIN",
    action: isActive ? "restaurant.reactivate" : "restaurant.pause",
    targetType: "Restaurant",
    targetId: restaurantId,
    details: restaurant.name,
  });
  revalidatePath("/admin/clientes");
}

export type CreateClientResult =
  | { ok: true; slug: string; menuUrl: string; kitchenUrl: string; loginUrl: string }
  | { ok: false; error: string };

export async function createClient(data: {
  clientName: string;
  ownerEmail: string;
  ownerPassword: string;
}): Promise<CreateClientResult> {
  const session = await requireSuperAdmin();

  if (data.clientName.trim().length < 2) {
    return { ok: false, error: "Nome inválido." };
  }
  if (data.ownerPassword.trim().length < 6) {
    return { ok: false, error: "A password do dono precisa ter pelo menos 6 caracteres." };
  }

  const existingUser = await prisma.user.findUnique({ where: { email: data.ownerEmail } });
  if (existingUser) {
    return { ok: false, error: "Já existe uma conta com este email." };
  }

  const slug = await uniqueSlug(data.clientName);

  const client = await prisma.client.create({
    data: {
      name: data.clientName.trim(),
      restaurants: {
        create: {
          slug,
          name: data.clientName.trim(),
          users: {
            create: {
              email: data.ownerEmail.trim().toLowerCase(),
              passwordHash: await bcrypt.hash(data.ownerPassword, 10),
              name: data.clientName.trim(),
              role: "OWNER",
            },
          },
        },
      },
    },
    include: { restaurants: true },
  });
  const restaurant = client.restaurants[0];

  await logAudit({
    actorEmail: session.user.email!,
    actorRole: "SUPER_ADMIN",
    action: "client.create",
    targetType: "Client",
    targetId: client.id,
    details: client.name,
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

export type AddRestaurantResult = { ok: true; slug: string } | { ok: false; error: string };

export async function addRestaurantToClient(
  clientId: string,
  restaurantName: string
): Promise<AddRestaurantResult> {
  const session = await requireSuperAdmin();

  if (restaurantName.trim().length < 2) {
    return { ok: false, error: "Nome inválido." };
  }
  const client = await prisma.client.findUnique({ where: { id: clientId } });
  if (!client) {
    return { ok: false, error: "Cliente não encontrado." };
  }

  const slug = await uniqueSlug(restaurantName);
  const restaurant = await prisma.restaurant.create({
    data: { slug, name: restaurantName.trim(), clientId },
  });

  await logAudit({
    actorEmail: session.user.email!,
    actorRole: "SUPER_ADMIN",
    action: "restaurant.create",
    targetType: "Restaurant",
    targetId: restaurant.id,
    details: `${restaurant.name} (cliente ${client.name})`,
  });

  revalidatePath("/admin/clientes");
  return { ok: true, slug: restaurant.slug };
}

export type EnterClientResult =
  | { ok: true; restaurantId: string }
  | { ok: false; error: string };

// Super admin "entrando como" um cliente, sem precisar de logout/login — a
// troca de sessão de verdade acontece no cliente via next-auth update(), isto
// aqui só confere permissão e registra no histórico.
export async function enterRestaurant(restaurantId: string): Promise<EnterClientResult> {
  const session = await requireSuperAdmin();
  const restaurant = await prisma.restaurant.findUnique({ where: { id: restaurantId } });
  if (!restaurant) {
    return { ok: false, error: "Restaurante não encontrado." };
  }

  await logAudit({
    actorEmail: session.user.email!,
    actorRole: "SUPER_ADMIN",
    action: "impersonate.start",
    targetType: "Restaurant",
    targetId: restaurant.id,
    details: restaurant.name,
  });

  return { ok: true, restaurantId: restaurant.id };
}

export async function listAuditLog(cursor?: string) {
  await requireSuperAdmin();
  const logs = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 50,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  });
  return logs;
}
