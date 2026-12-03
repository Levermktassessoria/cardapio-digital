import { getRestaurantFilter } from "@/lib/session";
import { ensurePresetThemes, listThemesForGallery } from "@/lib/actions/menu-themes";
import { SearchClientPlaceholder } from "@/components/SearchClientPlaceholder";
import { ModelosGalleryClient } from "./ModelosGalleryClient";

export default async function ModelosPage() {
  const ctx = await getRestaurantFilter();
  if (!ctx.restaurantId) return <SearchClientPlaceholder what="a central de modelos" />;

  await ensurePresetThemes();
  const { presets, own, activeMenuThemeId } = await listThemesForGallery();

  return <ModelosGalleryClient presets={presets} own={own} activeMenuThemeId={activeMenuThemeId} />;
}
