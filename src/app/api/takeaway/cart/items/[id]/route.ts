import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const updateSchema = z.object({ quantity: z.number().int().min(0).max(50) });

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const body = await req.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  if (parsed.data.quantity === 0) {
    await prisma.takeawayCartItem.delete({ where: { id: params.id } }).catch(() => null);
  } else {
    await prisma.takeawayCartItem
      .update({ where: { id: params.id }, data: { quantity: parsed.data.quantity } })
      .catch(() => null);
  }

  return NextResponse.json({ ok: true });
}
