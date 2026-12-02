"use server";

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

export async function createTable(label: string) {
  const session = await requireRestaurantSession();
  const restaurant = await prisma.restaurant.findUnique({
    where: { id: session.user.restaurantId },
  });
  if (!restaurant) throw new Error("Restaurante não encontrado");

  const base = `${restaurant.slug}-${slugifyCode(label)}`;
  let code = base;
  let suffix = 1;
  while (await prisma.table.findUnique({ where: { code } })) {
    code = `${base}-${suffix++}`;
  }

  await prisma.table.create({
    data: { label, code, restaurantId: session.user.restaurantId },
  });
  revalidatePath("/admin/mesas");
}

export async function deleteTable(tableId: string) {
  const session = await requireRestaurantSession();
  await prisma.table.deleteMany({
    where: { id: tableId, restaurantId: session.user.restaurantId },
  });
  revalidatePath("/admin/mesas");
}
