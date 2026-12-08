import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { checkStaffOrderAccess } from "@/lib/session";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const resolveSchema = z.object({
  type: z.enum(["WAITER", "BILL"]),
});

// Funcionário marca o aviso como resolvido na tela da cozinha/balcão — sem
// login, igual o resto das telas de ambiente.
export async function POST(req: NextRequest, { params }: { params: { tableCode: string } }) {
  if (!(await checkStaffOrderAccess())) {
    return NextResponse.json({ error: "Você não tem permissão pra essa ação." }, { status: 403 });
  }

  const body = await req.json();
  const parsed = resolveSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const table = await prisma.table.findUnique({ where: { code: params.tableCode } });
  if (!table) {
    return NextResponse.json({ error: "Mesa não encontrada" }, { status: 404 });
  }

  await prisma.table.update({
    where: { id: table.id },
    data: parsed.data.type === "WAITER" ? { callWaiterAt: null } : { requestBillAt: null },
  });

  return NextResponse.json({ ok: true });
}
