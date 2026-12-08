"use server";

import crypto from "crypto";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireRestaurantSession } from "@/lib/session";

function slugifyCode(input: string) {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

// Pedaço aleatório no fim do código da mesa — sem isso, o código era só
// "slug-do-restaurante-mesa-1", "mesa-2"... totalmente previsível (o slug é
// público, aparece na própria URL do cardápio), então bastava alguém
// imaginar o padrão pra acessar qualquer mesa sem nunca ter visto o QR
// dela. Com esse sufixo não tem padrão nenhum pra adivinhar.
function randomCodeSuffix() {
  return crypto.randomBytes(6).toString("base64url");
}

export async function createTable(
  label: string,
  opts?: { floorAreaId?: string | null; posX?: number; posY?: number }
) {
  const session = await requireRestaurantSession();
  const restaurant = await prisma.restaurant.findUnique({
    where: { id: session.user.restaurantId },
  });
  if (!restaurant) throw new Error("Restaurante não encontrado");

  const base = `${restaurant.slug}-${slugifyCode(label)}`;
  let code = `${base}-${randomCodeSuffix()}`;
  while (await prisma.table.findUnique({ where: { code } })) {
    code = `${base}-${randomCodeSuffix()}`;
  }

  const table = await prisma.table.create({
    data: {
      label,
      code,
      restaurantId: session.user.restaurantId,
      floorAreaId: opts?.floorAreaId ?? null,
      posX: opts?.posX,
      posY: opts?.posY,
    },
  });
  revalidatePath("/admin/mesas");
  revalidatePath("/admin/mesas/qr-codes");
  return table;
}

export async function deleteTable(tableId: string) {
  const session = await requireRestaurantSession();
  await prisma.table.deleteMany({
    where: { id: tableId, restaurantId: session.user.restaurantId },
  });
  revalidatePath("/admin/mesas");
  revalidatePath("/admin/mesas/qr-codes");
}

export async function renameTable(tableId: string, label: string) {
  const session = await requireRestaurantSession();
  const trimmed = label.trim();
  if (trimmed.length < 1) return { ok: false as const, error: "Nome inválido." };

  const updated = await prisma.table.updateMany({
    where: { id: tableId, restaurantId: session.user.restaurantId },
    data: { label: trimmed },
  });
  if (updated.count === 0) return { ok: false as const, error: "Mesa não encontrada." };

  revalidatePath("/admin/mesas");
  revalidatePath("/admin/mesas/qr-codes");
  return { ok: true as const };
}

// Chamado ao soltar o arrasto na planta — posição é em "unidade do quadro",
// não pixel de tela (sobrevive a zoom/pan). floorAreaId null tira a mesa de
// qualquer área (volta pra "Sem área").
export async function updateTablePosition(
  tableId: string,
  floorAreaId: string | null,
  posX: number,
  posY: number
) {
  const session = await requireRestaurantSession();
  const updated = await prisma.table.updateMany({
    where: { id: tableId, restaurantId: session.user.restaurantId },
    data: { floorAreaId, posX, posY },
  });
  if (updated.count === 0) return { ok: false as const, error: "Mesa não encontrada." };

  revalidatePath("/admin/mesas");
  return { ok: true as const };
}

export async function updateTableShape(tableId: string, shape: "ROUND" | "SQUARE") {
  const session = await requireRestaurantSession();
  const updated = await prisma.table.updateMany({
    where: { id: tableId, restaurantId: session.user.restaurantId },
    data: { shape },
  });
  if (updated.count === 0) return { ok: false as const, error: "Mesa não encontrada." };

  revalidatePath("/admin/mesas");
  return { ok: true as const };
}

// "Mesa" virtual usada só por Cardápio → Fazer pedido manualmente — não é
// uma mesa física (sem QR code, não aparece em Mesas/QR codes), existe só
// pra dar um tableCode válido pros pedidos feitos pelo balcão. Idempotente:
// cria na primeira vez, depois sempre reaproveita a mesma linha.
export async function ensureStaffOrderTable() {
  const session = await requireRestaurantSession();
  const existing = await prisma.table.findFirst({
    where: { restaurantId: session.user.restaurantId, isStaffOrderTable: true },
  });
  if (existing) return existing.code;

  const code = `${session.user.restaurantSlug}-balcao-manual`;
  const created = await prisma.table.create({
    data: { label: "Balcão", code, restaurantId: session.user.restaurantId, isStaffOrderTable: true },
  });
  return created.code;
}
