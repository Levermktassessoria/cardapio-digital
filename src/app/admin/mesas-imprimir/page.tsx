import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { prisma } from "@/lib/prisma";
import { getRestaurantFilter, requireFeaturePage } from "@/lib/session";
import { getTableEntryPath } from "@/lib/restaurant-data";
import { PrintButton } from "./PrintButton";

export default async function ImprimirMesasPage({
  searchParams,
}: {
  searchParams: { tableId?: string; all?: string };
}) {
  const { restaurantId } = await getRestaurantFilter();
  if (!restaurantId) redirect("/admin/mesas/qr-codes");
  await requireFeaturePage("mesas");
  const restaurant = await prisma.restaurant.findUnique({
    where: { id: restaurantId },
  });
  if (!restaurant) return null;

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

  const tables =
    searchParams.all === "true"
      ? await prisma.table.findMany({
          where: { restaurantId: restaurant.id },
          orderBy: { createdAt: "asc" },
        })
      : await prisma.table.findMany({
          where: { id: searchParams.tableId ?? "", restaurantId: restaurant.id },
        });

  const tablesWithQr = await Promise.all(
    tables.map(async (table) => {
      const url = `${siteUrl}${getTableEntryPath(restaurant, table)}`;
      const qrDataUrl = await QRCode.toDataURL(url, { width: 500, margin: 1 });
      return { ...table, url, qrDataUrl };
    })
  );

  return (
    <div className="bg-neutral-100 print:bg-white">
      <div className="sticky top-0 z-10 flex justify-center gap-2 bg-white p-4 shadow print:hidden">
        <PrintButton />
      </div>

      {tablesWithQr.map((table) => (
        <div
          key={table.id}
          className="mx-auto flex min-h-[90vh] max-w-2xl flex-col items-center justify-center p-10 text-center print:min-h-screen print:break-after-page"
        >
          <div
            className="mb-8 w-full rounded-2xl px-6 py-4 text-2xl font-bold text-white"
            style={{ backgroundColor: restaurant.brandColor }}
          >
            {restaurant.name}
          </div>
          <h1 className="mb-6 text-4xl font-bold text-neutral-900">{table.label}</h1>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={table.qrDataUrl} alt={`QR code ${table.label}`} className="h-80 w-80" />
          <p className="mt-6 max-w-sm text-lg text-neutral-600">
            Aponte a câmera do telemóvel e peça pelo cardápio digital
          </p>
          <p className="mt-4 break-all text-xs text-neutral-400">{table.url}</p>
        </div>
      ))}

      {tablesWithQr.length === 0 && (
        <p className="p-10 text-center text-sm text-neutral-500">Nenhuma mesa encontrada.</p>
      )}
    </div>
  );
}
