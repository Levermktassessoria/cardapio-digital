"use server";

import crypto from "crypto";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireFeatureAction } from "@/lib/session";

function slugifyCode(input: string) {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

// Pedaço aleatório no fim do código da mesa — sem isso, o código era só
// "slug-do-restaurante-mesa-1", "mesa-2"... totalmente previsível (o slug é
// público, aparece na própria URL do cardápio), então bastava alguém
// imaginar o padrão pra acessar qualquer mesa sem nunca ter visto o QR
// dela. Com esse sufixo não tem padrão nenhum pra adivinhar.
function randomCodeSuffix() {
  return crypto.randomBytes(6).toString("base64url");
}

export async function createTable(
  label: string,
  opts?: { floorAreaId?: string | null; posX?: number; posY?: number; shape?: "ROUND" | "SQUARE" }
) {
  const session = await requireFeatureAction("mesas", "edit");
  const restaurant = await prisma.restaurant.findUnique({
    where: { id: session.user.restaurantId },
  });
  if (!restaurant) throw new Error("Restaurante não encontrado");

  const base = `${restaurant.slug}-${slugifyCode(label)}`;
  let code = `${base}-${randomCodeSuffix()}`;
  while (await prisma.table.findUnique({ where: { code } })) {
    code = `${base}-${randomCodeSuffix()}`;
  }

  const table = await prisma.table.create({
    data: {
      label,
      code,
      restaurantId: session.user.restaurantId,
      floorAreaId: opts?.floorAreaId ?? null,
      posX: opts?.posX,
      posY: opts?.posY,
      shape: opts?.shape ?? "ROUND",
    },
  });
  revalidatePath("/admin/mesas");
  revalidatePath("/admin/mesas/qr-codes");
  return table;
}

export async function deleteTable(tableId: string) {
  const session = await requireFeatureAction("mesas", "edit");
  await prisma.table.deleteMany({
    where: { id: tableId, restaurantId: session.user.restaurantId },
  });
  revalidatePath("/admin/mesas");
  revalidatePath("/admin/mesas/qr-codes");
}

export async function renameTable(tableId: string, label: string) {
  const session = await requireFeatureAction("mesas", "edit");
  const trimmed = label.trim();
  if (trimmed.length < 1) return { ok: false as const, error: "Nome inválido." };

  const updated = await prisma.table.updateMany({
    where: { id: tableId, restaurantId: session.user.restaurantId },
    data: { label: trimmed },
  });
  if (updated.count === 0) return { ok: false as const, error: "Mesa não encontrada." };

  revalidatePath("/admin/mesas");
  revalidatePath("/admin/mesas/qr-codes");
  return { ok: true as const };
}

// Chamado ao soltar o arrasto na planta — posição é em "unidade do quadro",
// não pixel de tela (sobrevive a zoom/pan). floorAreaId null tira a mesa de
// qualquer área (volta pra "Sem área").
export async function updateTablePosition(
  tableId: string,
  floorAreaId: string | null,
  posX: number,
  posY: number
) {
  const session = await requireFeatureAction("mesas", "edit");
  const updated = await prisma.table.updateMany({
    where: { id: tableId, restaurantId: session.user.restaurantId },
    data: { floorAreaId, posX, posY },
  });
  if (updated.count === 0) return { ok: false as const, error: "Mesa não encontrada." };

  revalidatePath("/admin/mesas");
  return { ok: true as const };
}

export async function updateTableShape(tableId: string, shape: "ROUND" | "SQUARE") {
  const session = await requireFeatureAction("mesas", "edit");
  const updated = await prisma.table.updateMany({
    where: { id: tableId, restaurantId: session.user.restaurantId },
    data: { shape },
  });
  if (updated.count === 0) return { ok: false as const, error: "Mesa não encontrada." };

  revalidatePath("/admin/mesas");
  return { ok: true as const };
}

// Funcionário aprova o pedido de acesso (mesa piscando na planta) — um
// toque só, sem popup de confirmar, igual o resto dos avisos rápidos.
export async function approveTableSession(tableId: string) {
  const session = await requireFeatureAction("mesas", "edit");
  const updated = await prisma.table.updateMany({
    where: { id: tableId, restaurantId: session.user.restaurantId, sessionStatus: "PENDENTE" },
    data: { sessionStatus: "ABERTA", sessionOpenedAt: new Date() },
  });
  if (updated.count === 0) return { ok: false as const, error: "Mesa não está pedindo acesso." };

  revalidatePath("/admin/mesas");
  return { ok: true as const };
}

// Funcionário recusa o pedido de acesso — volta pra LIVRE direto (nunca
// chegou a abrir sessão, então não tem pedido/carrinho pra checar, diferente
// de releaseTable).
export async function declineTableSession(tableId: string) {
  const session = await requireFeatureAction("mesas", "edit");
  const updated = await prisma.table.updateMany({
    where: { id: tableId, restaurantId: session.user.restaurantId, sessionStatus: "PENDENTE" },
    data: { sessionStatus: "LIVRE", sessionRequestedAt: null },
  });
  if (updated.count === 0) return { ok: false as const, error: "Mesa não está pedindo acesso." };

  revalidatePath("/admin/mesas");
  return { ok: true as const };
}

// "Liberar mesa" — volta pra LIVRE, pra o QR físico (permanente) pedir
// aprovação de novo da próxima vez que alguém escanear. Nunca libera se
// ainda tiver pedido em aberto (ninguém pode liberar e deixar o próximo
// grupo caindo no meio do pedido de quem já foi embora) — checa e escreve
// na mesma transação, pra não ter brecha de um pedido chegar bem no meio.
export async function releaseTable(tableId: string) {
  const session = await requireFeatureAction("mesas", "edit");

  return prisma.$transaction(async (tx) => {
    const table = await tx.table.findFirst({
      where: { id: tableId, restaurantId: session.user.restaurantId },
    });
    if (!table) return { ok: false as const, error: "Mesa não encontrada." };

    const activeOrders = await tx.order.count({
      where: { tableId, status: { notIn: ["DELIVERED", "CANCELLED"] } },
    });
    if (activeOrders > 0) {
      return { ok: false as const, error: "Essa mesa ainda tem pedido em aberto — espere terminar antes de liberar." };
    }

    await tx.tableCart.deleteMany({ where: { tableId } });
    await tx.table.update({
      where: { id: tableId },
      data: {
        sessionStatus: "LIVRE",
        sessionRequestedAt: null,
        sessionOpenedAt: null,
        callWaiterAt: null,
        requestBillAt: null,
        // Encerra o rodízio junto (não tem ação separada nesta primeira
        // versão — ver plano) — a próxima mesa aberta nunca herda acesso.
        activeRodizioMenuId: null,
      },
    });

    return { ok: true as const };
  }).then((result) => {
    if (result.ok) revalidatePath("/admin/mesas");
    return result;
  });
}

export type TableSessionOrderView = {
  id: string;
  status: string;
  totalCents: number;
  items: { id: string; nameSnapshot: string; quantity: number }[];
};

// Resumo rápido dos pedidos feitos NESTA sessão da mesa (desde que foi
// aprovada em sessionOpenedAt) — pro dono não precisar trocar pra página de
// Pedidos só pra ver o que já saiu antes de liberar. Sem sessão aberta
// (sessionOpenedAt nulo) devolve vazio. Mesmo critério de filtro já usado
// em Pedidos: pedido 100% de peças inclusas de rodízio nunca aparece aqui
// (a entrada do nível, que é o pedido de verdade, aparece normal).
export async function getTableSessionOrders(
  tableId: string
): Promise<{ orders: TableSessionOrderView[]; totalCents: number }> {
  const session = await requireFeatureAction("mesas", "view");

  const table = await prisma.table.findFirst({
    where: { id: tableId, restaurantId: session.user.restaurantId },
    select: { sessionOpenedAt: true },
  });
  if (!table?.sessionOpenedAt) return { orders: [], totalCents: 0 };

  const orders = await prisma.order.findMany({
    where: { tableId, status: { not: "CANCELLED" }, createdAt: { gte: table.sessionOpenedAt } },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      status: true,
      totalCents: true,
      items: { select: { id: true, nameSnapshot: true, quantity: true, isRodizioInclusion: true } },
    },
  });

  const visible = orders.filter((o) => o.items.some((i) => !i.isRodizioInclusion));
  const views: TableSessionOrderView[] = visible.map((o) => ({
    id: o.id,
    status: o.status,
    totalCents: o.totalCents,
    items: o.items.filter((i) => !i.isRodizioInclusion).map((i) => ({ id: i.id, nameSnapshot: i.nameSnapshot, quantity: i.quantity })),
  }));

  return { orders: views, totalCents: visible.reduce((sum, o) => sum + o.totalCents, 0) };
}

// "Mesa" virtual usada só por Cardápio → Fazer pedido manualmente — não é
// uma mesa física (sem QR code, não aparece em Mesas/QR codes), existe só
// pra dar um tableCode válido pros pedidos feitos pelo balcão. Idempotente:
// cria na primeira vez, depois sempre reaproveita a mesma linha.
// Único uso é a página "Fazer pedido manualmente", que fica dentro do
// menu Cardápio (não Mesas) — por isso checa permissão de "cardapio", não
// "mesas", mesmo criando uma linha em Table.
export async function ensureStaffOrderTable() {
  const session = await requireFeatureAction("cardapio", "edit");
  const existing = await prisma.table.findFirst({
    where: { restaurantId: session.user.restaurantId, isStaffOrderTable: true },
  });
  if (existing) return existing.code;

  const code = `${session.user.restaurantSlug}-balcao-manual`;
  const created = await prisma.table.create({
    data: { label: "Balcão", code, restaurantId: session.user.restaurantId, isStaffOrderTable: true },
  });
  return created.code;
}
