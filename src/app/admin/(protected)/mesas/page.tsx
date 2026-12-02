import QRCode from "qrcode";
import { prisma } from "@/lib/prisma";
import { getRestaurantFilter } from "@/lib/session";
import { SearchClientPlaceholder } from "@/components/SearchClientPlaceholder";
import { PageClientFilterBar } from "@/components/PageClientFilterBar";
import { AddTableForm } from "./AddTableForm";
import { DeleteTableButton } from "./DeleteTableButton";

export default async function MesasPage() {
  const ctx = await getRestaurantFilter();
  const isSuperAdmin = ctx.session.user.role === "SUPER_ADMIN";

  if (!ctx.restaurantId) {
    return (
      <div className="space-y-6">
        {isSuperAdmin && <PageClientFilterBar currentRestaurantName={ctx.session.user.restaurantName} />}
        <SearchClientPlaceholder what="as mesas" />
      </div>
    );
  }
  const { restaurantId, restaurantSlug } = ctx;

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

  const tables = await prisma.table.findMany({
    where: { restaurantId },
    orderBy: { createdAt: "asc" },
  });

  const tablesWithQr = await Promise.all(
    tables.map(async (table) => {
      const url = `${siteUrl}/r/${restaurantSlug}/m/${table.code}`;
      const qrDataUrl = await QRCode.toDataURL(url, { width: 220 });
      return { ...table, url, qrDataUrl };
    })
  );

  return (
    <div className="space-y-6">
      {isSuperAdmin && <PageClientFilterBar currentRestaurantName={ctx.session.user.restaurantName} />}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <AddTableForm />
        {tablesWithQr.length > 0 && (
          <a
            href="/admin/mesas-imprimir?all=true"
            target="_blank"
            rel="noreferrer"
            className="shrink-0 rounded-lg border px-4 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-100"
          >
            Imprimir / Baixar todas em PDF
          </a>
        )}
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {tablesWithQr.map((table) => (
          <div key={table.id} className="rounded-xl border bg-white p-4 text-center">
            <p className="mb-2 font-medium">{table.label}</p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={table.qrDataUrl} alt={`QR code ${table.label}`} className="mx-auto" />
            <a href={table.url} target="_blank" rel="noreferrer" className="mt-2 block break-all text-xs text-blue-600">
              {table.url}
            </a>
            <a
              href={`/admin/mesas-imprimir?tableId=${table.id}`}
              target="_blank"
              rel="noreferrer"
              className="mt-2 block w-full rounded-lg border px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-100"
            >
              Imprimir / Baixar PDF
            </a>
            <DeleteTableButton tableId={table.id} />
          </div>
        ))}
        {tablesWithQr.length === 0 && (
          <p className="text-sm text-neutral-500">Adicione a sua primeira mesa pra gerar o QR code.</p>
        )}
      </div>
    </div>
  );
}
