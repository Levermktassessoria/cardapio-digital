import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { normalizePhone } from "@/lib/phone";
import { takeawayCustomerCookieName, TAKEAWAY_COOKIE_OPTIONS } from "@/lib/takeaway-cookies";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const registerSchema = z.object({
  restaurantSlug: z.string().min(1),
  name: z.string().min(2).max(120),
  phone: z.string().min(6).max(30),
  email: z.string().email(),
});

// Cadastro de cliente do takeaway — identifica pelo telefone normalizado
// (sempre o mesmo Customer pro mesmo telefone, no mesmo restaurante),
// atualizando nome/email a cada envio (corrige erro de digitação
// sozinho). Marca um cookie com o id do cliente, pra não pedir cadastro de
// novo na próxima visita do mesmo navegador.
export async function POST(req: NextRequest) {
  const body = await req.json();
  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Preencha nome, telefone e email corretamente." }, { status: 400 });
  }
  const { restaurantSlug, name, phone, email } = parsed.data;

  const restaurant = await prisma.restaurant.findUnique({ where: { slug: restaurantSlug } });
  if (!restaurant) {
    return NextResponse.json({ error: "Restaurante não encontrado" }, { status: 404 });
  }

  const normalizedPhone = normalizePhone(phone);
  if (normalizedPhone.replace("+", "").length < 6) {
    return NextResponse.json({ error: "Telefone inválido." }, { status: 400 });
  }

  const customer = await prisma.customer.upsert({
    where: { restaurantId_phone: { restaurantId: restaurant.id, phone: normalizedPhone } },
    create: {
      restaurantId: restaurant.id,
      name: name.trim(),
      phone: normalizedPhone,
      email: email.trim().toLowerCase(),
    },
    update: {
      name: name.trim(),
      email: email.trim().toLowerCase(),
    },
  });

  const res = NextResponse.json({
    customer: { id: customer.id, name: customer.name, phone: customer.phone, email: customer.email },
  });
  res.cookies.set(takeawayCustomerCookieName(restaurantSlug), customer.id, TAKEAWAY_COOKIE_OPTIONS);
  return res;
}
