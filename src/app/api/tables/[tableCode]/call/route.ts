import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const callSchema = z.object({
  type: z.enum(["WAITER", "BILL"]),
});

// Cliente toca em "Chamar empregado"/"Pedir a conta" no cardápio — sem
// login, só pelo código da mesa (como o resto do fluxo do cliente).
export async function POST(req: NextRequest, { params }: { params: { tableCode: string } }) {
  const body = await req.json();
  const parsed = callSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const table = await prisma.table.findUnique({ where: { code: params.tableCode } });
  if (!table) {
    return NextResponse.json({ error: "Mesa não encontrada" }, { status: 404 });
  }
  if (!table.isStaffOrderTable && table.sessionStatus !== "ABERTA") {
    return NextResponse.json({ error: "Essa mesa ainda não foi liberada pelo restaurante" }, { status: 403 });
  }

  const now = new Date();
  await prisma.table.update({
    where: { id: table.id },
    data: parsed.data.type === "WAITER" ? { callWaiterAt: now } : { requestBillAt: now },
  });

  return NextResponse.json({ ok: true });
}
