import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { normalizePhone } from "@/lib/phone";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// Puro GET de leitura — nunca cria/atualiza nada (isso continua só em
// POST /api/takeaway/customer). Usado no checkout pra reconhecer um
// cliente que já pediu antes só pelo telefone, preenchendo nome/email
// sozinho em vez de pedir de novo.
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const restaurantSlug = searchParams.get("restaurantSlug");
  const phone = searchParams.get("phone");
  if (!restaurantSlug || !phone) {
    return NextResponse.json({ error: "restaurantSlug e phone são obrigatórios" }, { status: 400 });
  }

  const restaurant = await prisma.restaurant.findUnique({ where: { slug: restaurantSlug } });
  if (!restaurant) {
    return NextResponse.json({ customer: null }, { headers: { "Cache-Control": "no-store, max-age=0" } });
  }

  const normalizedPhone = normalizePhone(phone);
  const customer = await prisma.customer.findUnique({
    where: { restaurantId_phone: { restaurantId: restaurant.id, phone: normalizedPhone } },
    select: { name: true, email: true },
  });

  return NextResponse.json(
    { customer: customer ?? null },
    { headers: { "Cache-Control": "no-store, max-age=0" } }
  );
}
