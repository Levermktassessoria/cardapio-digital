import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const schema = z.object({ itemIds: z.array(z.string().min(1)).min(1).max(200) });

export async function POST(req: NextRequest) {
  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  await prisma.menuItem.updateMany({
    where: { id: { in: parsed.data.itemIds } },
    data: { viewCount: { increment: 1 } },
  });

  return NextResponse.json({ ok: true });
}
