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

// Todo restaurante novo já nasce com esses dois ambientes de produção —
// o dono pode criar quantos outros quiser depois (Bar, Balcão de Pizza...).
const DEFAULT_ENVIRONMENTS = [
  { name: "Cozinha", slug: "cozinha", order: 0 },
  { name: "Balcão", slug: "balcao", order: 1 },
];

export async function listClients() {
  await requireSuperAdmin();
  const clients = await prisma.client.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      restaurants: {
        orderBy: { createdAt: "asc" },
        include: {
          users: { select: { id: true, email: true }, where: { role: "OWNER" } },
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
      pdfImportLimitPerMonth: r.pdfImportLimitPerMonth,
      translationGenerateLimitPerMonth: r.translationGenerateLimitPerMonth,
    })),
  }));
}

export type ResetOwnerPasswordResult = { ok: true } | { ok: false; error: string };

// Único jeito de recuperar acesso hoje (sem envio de e-mail/"esqueci minha
// senha") — a agência define uma senha nova pro dono direto por aqui.
export async function resetOwnerPassword(
  restaurantId: string,
  newPassword: string
): Promise<ResetOwnerPasswordResult> {
  const session = await requireSuperAdmin();

  if (newPassword.trim().length < 6) {
    return { ok: false, error: "A password precisa ter pelo menos 6 caracteres." };
  }

  const owner = await prisma.user.findFirst({ where: { restaurantId, role: "OWNER" } });
  if (!owner) {
    return { ok: false, error: "Não encontrei o login do dono desse restaurante." };
  }

  await prisma.user.update({
    where: { id: owner.id },
    data: { passwordHash: await bcrypt.hash(newPassword, 10) },
  });

  await logAudit({
    actorEmail: session.user.email!,
    actorRole: "SUPER_ADMIN",
    action: "owner.password_reset",
    targetType: "Restaurant",
    targetId: restaurantId,
    details: owner.email,
  });

  revalidatePath("/admin/configuracoes");
  return { ok: true };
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
  revalidatePath("/admin/configuracoes");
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
  revalidatePath("/admin/configuracoes");
}

// Sobrescreve os limites mensais de uso de IA de UM restaurante — o padrão
// (ver Restaurant.pdfImportLimitPerMonth/translationGenerateLimitPerMonth no
// schema) já vale sozinho pra todo restaurante novo; isso é só a exceção.
export async function setRestaurantLimits(
  restaurantId: string,
  data: { pdfImportLimitPerMonth: number; translationGenerateLimitPerMonth: number }
) {
  const session = await requireSuperAdmin();
  const restaurant = await prisma.restaurant.update({
    where: { id: restaurantId },
    data: {
      pdfImportLimitPerMonth: Math.max(0, Math.round(data.pdfImportLimitPerMonth)),
      translationGenerateLimitPerMonth: Math.max(0, Math.round(data.translationGenerateLimitPerMonth)),
    },
  });
  await logAudit({
    actorEmail: session.user.email!,
    actorRole: "SUPER_ADMIN",
    action: "restaurant.set_ai_limits",
    targetType: "Restaurant",
    targetId: restaurantId,
    details: `PDF: ${restaurant.pdfImportLimitPerMonth}/mês, Idiomas: ${restaurant.translationGenerateLimitPerMonth}/mês`,
  });
  revalidatePath("/admin/configuracoes");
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
          environments: { create: DEFAULT_ENVIRONMENTS },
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
    data: {
      slug,
      name: restaurantName.trim(),
      clientId,
      environments: { create: DEFAULT_ENVIRONMENTS },
    },
  });

  await logAudit({
    actorEmail: session.user.email!,
    actorRole: "SUPER_ADMIN",
    action: "restaurant.create",
    targetType: "Restaurant",
    targetId: restaurant.id,
    details: `${restaurant.name} (cliente ${client.name})`,
  });

  revalidatePath("/admin/configuracoes");
  return { ok: true, slug: restaurant.slug };
}

// Lista leve (sem contagens pesadas) pra busca/seletor de cliente — usada no
// topo do painel, não na página de gestão.
// Cliente ou restaurante pausado nunca aparece aqui — entrar num restaurante
// pausado é um beco sem saída (requireRestaurantSession manda pra
// /admin/suspenso, que só tem botão de sair). Filtrar na origem evita esse
// clique; o switch_restaurant em auth.ts também revalida isso no servidor.
export async function listClientsForPicker() {
  await requireSuperAdmin();
  const clients = await prisma.client.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      restaurants: { where: { isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true } },
    },
  });
  return clients.filter((c) => c.restaurants.length > 0);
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
