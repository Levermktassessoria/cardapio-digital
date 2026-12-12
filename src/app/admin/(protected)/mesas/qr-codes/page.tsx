import QRCode from "qrcode";
import { prisma } from "@/lib/prisma";
import { getRestaurantFilter, requireFeaturePage } from "@/lib/session";
import { getTableEntryPath } from "@/lib/restaurant-data";
import { SearchClientPlaceholder } from "@/components/SearchClientPlaceholder";
import { AddTableForm } from "./AddTableForm";
import { DeleteTableButton } from "./DeleteTableButton";

export default async function MesasQrCodesPage() {
  const ctx = await getRestaurantFilter();
  if (!ctx.restaurantId) return <SearchClientPlaceholder what="as mesas" />;
  await requireFeaturePage("mesas");
  const { restaurantId } = ctx;

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

  const restaurant = await prisma.restaurant.findUnique({
    where: { id: restaurantId },
    select: { slug: true, welcomePageEnabled: true },
  });
  if (!restaurant) return null;

  const tables = await prisma.table.findMany({
    where: { restaurantId, isStaffOrderTable: false },
    orderBy: { createdAt: "asc" },
  });

  const tablesWithQr = await Promise.all(
    tables.map(async (table) => {
      const url = `${siteUrl}${getTableEntryPath(restaurant, table)}`;
      const qrDataUrl = await QRCode.toDataURL(url, { width: 220 });
      return { ...table, url, qrDataUrl };
    })
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <AddTableForm />
        {tablesWithQr.length > 0 && (
          <a
            href="/admin/mesas-imprimir?all=true"
            target="_blank"
            rel="noreferrer"
            className="shrink-0 rounded-lg border border-border px-4 py-2 text-sm font-medium text-text hover:bg-bg"
          >
            Imprimir / Baixar todas em PDF
          </a>
        )}
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {tablesWithQr.map((table) => (
          <div key={table.id} className="rounded-xl border border-border bg-surface p-4 text-center">
            <p className="mb-2 font-medium text-text">{table.label}</p>
            {/* QR precisa de fundo claro pra ler bem em qualquer câmera —
                deixado assim de propósito, nunca inverter pro modo escuro */}
            <div className="mx-auto w-fit rounded-lg bg-white p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={table.qrDataUrl} alt={`QR code ${table.label}`} className="mx-auto" />
            </div>
            <a href={table.url} target="_blank" rel="noreferrer" className="mt-2 block break-all text-xs text-blue-600">
              {table.url}
            </a>
            <a
              href={`/admin/mesas-imprimir?tableId=${table.id}`}
              target="_blank"
              rel="noreferrer"
              className="mt-2 block w-full rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-text hover:bg-bg"
            >
              Imprimir / Baixar PDF
            </a>
            <DeleteTableButton tableId={table.id} />
          </div>
        ))}
        {tablesWithQr.length === 0 && (
          <p className="text-sm text-text-muted">Adicione a sua primeira mesa pra gerar o QR code.</p>
        )}
      </div>
    </div>
  );
}
