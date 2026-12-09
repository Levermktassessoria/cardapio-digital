"use server";

import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { requireOwnerSession, FEATURES, type Feature } from "@/lib/session";

export async function listCargos() {
  const session = await requireOwnerSession();
  const cargos = await prisma.cargo.findMany({
    where: { restaurantId: session.user.restaurantId },
    include: { permissions: true, _count: { select: { users: true } } },
    orderBy: { createdAt: "asc" },
  });
  return cargos.map((c) => ({
    id: c.id,
    name: c.name,
    employeeCount: c._count.users,
    permissions: FEATURES.map((feature) => {
      const perm = c.permissions.find((p) => p.feature === feature);
      return { feature, canView: perm?.canView ?? false, canEdit: perm?.canEdit ?? false };
    }),
  }));
}

export async function createCargo(name: string) {
  const session = await requireOwnerSession();
  const trimmed = name.trim();
  if (!trimmed) return { ok: false as const, error: "Nome inválido." };
  await prisma.cargo.create({
    data: { name: trimmed, restaurantId: session.user.restaurantId },
  });
  revalidatePath("/admin/equipe");
  return { ok: true as const };
}

export async function renameCargo(cargoId: string, name: string) {
  const session = await requireOwnerSession();
  const trimmed = name.trim();
  if (!trimmed) return { ok: false as const, error: "Nome inválido." };
  await prisma.cargo.updateMany({
    where: { id: cargoId, restaurantId: session.user.restaurantId },
    data: { name: trimmed },
  });
  revalidatePath("/admin/equipe");
  return { ok: true as const };
}

export async function updateCargoPermission(
  cargoId: string,
  feature: Feature,
  data: { canView: boolean; canEdit: boolean }
) {
  const session = await requireOwnerSession();
  const cargo = await prisma.cargo.findFirst({
    where: { id: cargoId, restaurantId: session.user.restaurantId },
  });
  if (!cargo) return { ok: false as const, error: "Cargo não encontrado." };

  await prisma.cargoPermission.upsert({
    where: { cargoId_feature: { cargoId, feature } },
    create: { cargoId, feature, canView: data.canView, canEdit: data.canEdit },
    update: { canView: data.canView, canEdit: data.canEdit },
  });
  revalidatePath("/admin/equipe");
  return { ok: true as const };
}

export async function deleteCargo(cargoId: string) {
  const session = await requireOwnerSession();
  await prisma.cargo.deleteMany({ where: { id: cargoId, restaurantId: session.user.restaurantId } });
  revalidatePath("/admin/equipe");
}

export async function listEmployees() {
  const session = await requireOwnerSession();
  return prisma.user.findMany({
    where: { restaurantId: session.user.restaurantId, role: "STAFF" },
    select: {
      id: true,
      name: true,
      email: true,
      isActive: true,
      cargoId: true,
      cargo: { select: { name: true } },
    },
    orderBy: { createdAt: "asc" },
  });
}

export async function createEmployee(data: { name: string; email: string; password: string; cargoId: string }) {
  const session = await requireOwnerSession();
  const name = data.name.trim();
  const email = data.email.trim().toLowerCase();
  if (!name || !email || !data.password || data.password.length < 6) {
    return { ok: false as const, error: "Preencha nome, email e uma senha com pelo menos 6 caracteres." };
  }

  const cargo = await prisma.cargo.findFirst({
    where: { id: data.cargoId, restaurantId: session.user.restaurantId },
  });
  if (!cargo) return { ok: false as const, error: "Cargo inválido." };

  // email é único no sistema inteiro, não por restaurante — nunca
  // reaproveita/realoca silenciosamente um usuário já existente
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return { ok: false as const, error: "Esse email já tem uma conta no sistema." };

  const passwordHash = await bcrypt.hash(data.password, 10);
  await prisma.user.create({
    data: {
      name,
      email,
      passwordHash,
      role: "STAFF",
      restaurantId: session.user.restaurantId,
      cargoId: cargo.id,
    },
  });
  revalidatePath("/admin/equipe");
  return { ok: true as const };
}

export async function updateEmployeeCargo(userId: string, cargoId: string) {
  const session = await requireOwnerSession();
  const cargo = await prisma.cargo.findFirst({
    where: { id: cargoId, restaurantId: session.user.restaurantId },
  });
  if (!cargo) return { ok: false as const, error: "Cargo inválido." };

  await prisma.user.updateMany({
    where: { id: userId, restaurantId: session.user.restaurantId, role: "STAFF" },
    data: { cargoId },
  });
  revalidatePath("/admin/equipe");
  return { ok: true as const };
}

export async function toggleEmployeeActive(userId: string, isActive: boolean) {
  const session = await requireOwnerSession();
  await prisma.user.updateMany({
    where: { id: userId, restaurantId: session.user.restaurantId, role: "STAFF" },
    data: { isActive },
  });
  revalidatePath("/admin/equipe");
}

export async function resetEmployeePassword(userId: string, newPassword: string) {
  const session = await requireOwnerSession();
  if (!newPassword || newPassword.length < 6) {
    return { ok: false as const, error: "Senha precisa ter pelo menos 6 caracteres." };
  }
  const passwordHash = await bcrypt.hash(newPassword, 10);
  const updated = await prisma.user.updateMany({
    where: { id: userId, restaurantId: session.user.restaurantId, role: "STAFF" },
    data: { passwordHash },
  });
  if (updated.count === 0) return { ok: false as const, error: "Funcionário não encontrado." };
  return { ok: true as const };
}

export async function deleteEmployee(userId: string) {
  const session = await requireOwnerSession();
  await prisma.user.deleteMany({
    where: { id: userId, restaurantId: session.user.restaurantId, role: "STAFF" },
  });
  revalidatePath("/admin/equipe");
}
