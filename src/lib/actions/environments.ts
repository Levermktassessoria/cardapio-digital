"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireFeatureAction } from "@/lib/session";
import { logAudit } from "@/lib/audit";

// "m" e "avaliar" já são rotas públicas fixas (/r/[slug]/m/..., /r/[slug]/avaliar)
// — um ambiente não pode usar esses nomes, senão a tela dele nunca abriria.
const RESERVED_SLUGS = ["m", "avaliar"];

function slugify(input: string) {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export async function listEnvironments() {
  const session = await requireFeatureAction("ambientes", "view");
  return prisma.environment.findMany({
    where: { restaurantId: session.user.restaurantId },
    orderBy: { order: "asc" },
    include: { _count: { select: { items: true } } },
  });
}

export type CreateEnvironmentResult = { ok: true } | { ok: false; error: string };

export async function createEnvironment(name: string): Promise<CreateEnvironmentResult> {
  const session = await requireFeatureAction("ambientes", "edit");
  if (name.trim().length < 2) return { ok: false, error: "Nome inválido." };

  const base = slugify(name);
  if (!base || RESERVED_SLUGS.includes(base)) {
    return { ok: false, error: "Esse nome não pode ser usado, escolhe outro." };
  }

  let slug = base;
  let suffix = 1;
  while (
    await prisma.environment.findUnique({
      where: { restaurantId_slug: { restaurantId: session.user.restaurantId, slug } },
    })
  ) {
    slug = `${base}-${suffix++}`;
  }

  const count = await prisma.environment.count({ where: { restaurantId: session.user.restaurantId } });
  await prisma.environment.create({
    data: { name: name.trim(), slug, order: count, restaurantId: session.user.restaurantId },
  });

  await logAudit({
    actorEmail: session.user.email!,
    actorRole: session.user.role,
    action: "environment.create",
    targetType: "Restaurant",
    targetId: session.user.restaurantId,
    details: name.trim(),
  });

  revalidatePath("/admin/ambientes");
  revalidatePath("/admin/cardapio");
  return { ok: true };
}

export type DeleteEnvironmentResult = { ok: true } | { ok: false; error: string };

export async function deleteEnvironment(environmentId: string): Promise<DeleteEnvironmentResult> {
  const session = await requireFeatureAction("ambientes", "edit");
  const environment = await prisma.environment.findFirst({
    where: { id: environmentId, restaurantId: session.user.restaurantId },
    include: { _count: { select: { items: true } } },
  });
  if (!environment) return { ok: false, error: "Ambiente não encontrado." };
  if (environment._count.items > 0) {
    return {
      ok: false,
      error: `Tem ${environment._count.items} prato(s) usando este ambiente. Troque-os de ambiente antes de remover.`,
    };
  }

  const totalEnvironments = await prisma.environment.count({ where: { restaurantId: session.user.restaurantId } });
  if (totalEnvironments <= 1) {
    return { ok: false, error: "Precisa ter pelo menos um ambiente." };
  }

  await prisma.environment.delete({ where: { id: environmentId } });

  await logAudit({
    actorEmail: session.user.email!,
    actorRole: session.user.role,
    action: "environment.delete",
    targetType: "Restaurant",
    targetId: session.user.restaurantId,
    details: environment.name,
  });

  revalidatePath("/admin/ambientes");
  revalidatePath("/admin/cardapio");
  return { ok: true };
}
