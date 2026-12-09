import { getRestaurantFilter, requireFeaturePage } from "@/lib/session";
import { listBusinessHours } from "@/lib/actions/business-hours";
import { SearchClientPlaceholder } from "@/components/SearchClientPlaceholder";
import { HorariosClient } from "./HorariosClient";

export default async function HorariosPage() {
  const ctx = await getRestaurantFilter();
  if (!ctx.restaurantId) return <SearchClientPlaceholder what="o horário de funcionamento" />;
  await requireFeaturePage("encomendas");

  const { hours, whatsappNumber } = await listBusinessHours();

  return <HorariosClient initialHours={hours} initialWhatsappNumber={whatsappNumber ?? ""} />;
}
