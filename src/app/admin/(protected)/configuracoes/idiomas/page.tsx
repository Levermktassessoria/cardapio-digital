import { getRestaurantFilter, requireFeaturePage } from "@/lib/session";
import { listLanguageStatus } from "@/lib/actions/languages";
import { SearchClientPlaceholder } from "@/components/SearchClientPlaceholder";
import { IdiomasClient } from "./IdiomasClient";

export default async function IdiomasPage() {
  const ctx = await getRestaurantFilter();
  if (!ctx.restaurantId) return <SearchClientPlaceholder what="os idiomas" />;
  await requireFeaturePage("configuracoes");

  const { enabledLanguages, apiConfigured, usage } = await listLanguageStatus();

  return <IdiomasClient enabledLanguages={enabledLanguages} apiConfigured={apiConfigured} usage={usage} />;
}
