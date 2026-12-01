"use server";

import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";

export type CreateAgencyAdminResult = { ok: true; loginUrl: string } | { ok: false; error: string };

export async function createAgencyAdmin(data: {
  agencySecret: string;
  name: string;
  email: string;
  password: string;
}): Promise<CreateAgencyAdminResult> {
  if (!process.env.AGENCY_SECRET || data.agencySecret !== process.env.AGENCY_SECRET) {
    return { ok: false, error: "Senha da agência incorreta." };
  }
  if (data.password.trim().length < 6) {
    return { ok: false, error: "A password precisa ter pelo menos 6 caracteres." };
  }

  const existingUser = await prisma.user.findUnique({ where: { email: data.email.trim().toLowerCase() } });
  if (existingUser) {
    return { ok: false, error: "Já existe uma conta com este email." };
  }

  await prisma.user.create({
    data: {
      email: data.email.trim().toLowerCase(),
      passwordHash: await bcrypt.hash(data.password, 10),
      name: data.name.trim(),
      role: "SUPER_ADMIN",
      restaurantId: null,
    },
  });

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  return { ok: true, loginUrl: `${siteUrl}/admin/login` };
}
