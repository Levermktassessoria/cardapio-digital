"use server";

import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { logAudit } from "@/lib/audit";

export async function getMyAccount() {
  const session = await requireSession();
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { email: true, name: true },
  });
  return user;
}

// Restaurantes do mesmo cliente que o restaurante em uso agora — usado pro
// seletor "trocar de restaurante" (dono com mais de uma loja, ou super admin
// agindo como um cliente de várias lojas).
export async function listSwitchableRestaurants() {
  const session = await requireSession();
  if (!session.user.restaurantId || session.user.role === "STAFF") return [];

  const current = await prisma.restaurant.findUnique({
    where: { id: session.user.restaurantId },
    select: { clientId: true },
  });
  if (!current) return [];

  return prisma.restaurant.findMany({
    where: { clientId: current.clientId },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });
}

export type UpdateAccountResult = { ok: true } | { ok: false; error: string };

export async function updateMyAccount(data: {
  name: string;
  email: string;
  currentPassword: string;
  newPassword: string;
}): Promise<UpdateAccountResult> {
  const session = await requireSession();
  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!user) return { ok: false, error: "Conta não encontrada." };

  const validPassword = await bcrypt.compare(data.currentPassword, user.passwordHash);
  if (!validPassword) return { ok: false, error: "Senha atual incorreta." };

  if (data.name.trim().length < 2) return { ok: false, error: "Nome inválido." };

  const email = data.email.trim().toLowerCase();
  if (email !== user.email) {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) return { ok: false, error: "Já existe uma conta com este email." };
  }

  const changes: string[] = [];
  if (email !== user.email) changes.push("email");
  if (data.name.trim() !== user.name) changes.push("nome");

  const updateData: { name: string; email: string; passwordHash?: string } = {
    name: data.name.trim(),
    email,
  };
  if (data.newPassword) {
    if (data.newPassword.length < 6) {
      return { ok: false, error: "A nova senha precisa ter pelo menos 6 caracteres." };
    }
    updateData.passwordHash = await bcrypt.hash(data.newPassword, 10);
    changes.push("senha");
  }

  await prisma.user.update({ where: { id: user.id }, data: updateData });

  await logAudit({
    actorEmail: email,
    actorRole: user.role,
    action: "account.update",
    targetType: "User",
    targetId: user.id,
    details: changes.join(", "),
  });

  return { ok: true };
}
