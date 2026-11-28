import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  restaurantSlug: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  comment: z.string().optional(),
  customerName: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const restaurant = await prisma.restaurant.findUnique({
    where: { slug: parsed.data.restaurantSlug },
  });
  if (!restaurant) {
    return NextResponse.json({ error: "Restaurante não encontrado" }, { status: 404 });
  }

  const review = await prisma.review.create({
    data: {
      restaurantId: restaurant.id,
      rating: parsed.data.rating,
      comment: parsed.data.comment || null,
      customerName: parsed.data.customerName || null,
    },
  });

  return NextResponse.json({ review });
}
