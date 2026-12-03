import { notFound } from "next/navigation";
import { getRestaurantFilter } from "@/lib/session";
import { getOwnTheme } from "@/lib/actions/menu-themes";
import { SearchClientPlaceholder } from "@/components/SearchClientPlaceholder";
import { ThemeEditorForm } from "./ThemeEditorForm";

export default async function ThemeEditorPage({ params }: { params: { themeId: string } }) {
  const ctx = await getRestaurantFilter();
  if (!ctx.restaurantId) return <SearchClientPlaceholder what="o editor de modelo" />;

  const theme = await getOwnTheme(params.themeId);
  if (!theme) notFound();

  return <ThemeEditorForm theme={theme} />;
}
