import QRCode from "qrcode";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { AddTableForm } from "./AddTableForm";
import { DeleteTableButton } from "./DeleteTableButton";

export default async function MesasPage() {
  const session = await requireSession();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

  const tables = await prisma.table.findMany({
    where: { restaurantId: session.user.restaurantId },
    orderBy: { createdAt: "asc" },
  });

  const tablesWithQr = await Promise.all(
    tables.map(async (table) => {
      const url = `${siteUrl}/r/${session.user.restaurantSlug}/m/${table.code}`;
      const qrDataUrl = await QRCode.toDataURL(url, { width: 220 });
      return { ...table, url, qrDataUrl };
    })
  );

  return (
    <div className="space-y-6">
      <AddTableForm />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {tablesWithQr.map((table) => (
          <div key={table.id} className="rounded-xl border bg-white p-4 text-center">
            <p className="mb-2 font-medium">{table.label}</p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={table.qrDataUrl} alt={`QR code ${table.label}`} className="mx-auto" />
            <a href={table.url} target="_blank" rel="noreferrer" className="mt-2 block break-all text-xs text-blue-600">
              {table.url}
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
