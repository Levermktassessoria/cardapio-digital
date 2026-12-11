import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  itemIds: z.array(z.string().min(1)).min(1).max(200),
  // Nulo/ausente = cardápio de mesa (como sempre foi); "TAKEAWAY" = mesmo
  // produto visto no cardápio de takeaway — ver MenuItemViewEvent.channel.
  channel: z.literal("TAKEAWAY").optional(),
});

export async function POST(req: NextRequest) {
  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  await prisma.menuItemViewEvent.createMany({
    data: parsed.data.itemIds.map((menuItemId) => ({ menuItemId, channel: parsed.data.channel ?? null })),
  });

  return NextResponse.json({ ok: true });
}
