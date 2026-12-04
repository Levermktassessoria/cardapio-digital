import { getRestaurantFilter } from "@/lib/session";
import { getCancellationForm } from "@/lib/actions/cancellation-reasons";
import { SearchClientPlaceholder } from "@/components/SearchClientPlaceholder";
import { CancellationFormEditor } from "./CancellationFormEditor";

export default async function MotivosCancelamentoPage() {
  const ctx = await getRestaurantFilter();
  if (!ctx.restaurantId) return <SearchClientPlaceholder what="o formulário de cancelamento" />;

  const { title, reasons } = await getCancellationForm();

  return <CancellationFormEditor initialTitle={title} initialReasons={reasons} />;
}
