import { headingFontClassName } from "@/lib/fonts";
import { readableTextColor } from "@/lib/color";
import type { ResolvedTheme } from "@/lib/theme-resolve";

// Derivação pura de cor/fonte a partir do tema ativo — usada tanto pelo
// cardápio de mesa (MenuView.tsx) quanto pelo de takeaway (TakeawayView.tsx),
// cada um chamando com o seu próprio `theme`/`brandColor`, pra nunca
// divergir (mesma função, mesma saída pro mesmo tema).
export function resolveMenuDisplayStyle(theme: ResolvedTheme | null | undefined, brandColor: string) {
  const accentColor = theme?.primaryColor ?? brandColor;
  const categoryFont = headingFontClassName(theme?.categoryTitleFont ?? "default");
  const productFont = headingFontClassName(theme?.productTitleFont ?? "default");
  const descriptionFont = headingFontClassName(theme?.descriptionFont ?? "default");
  const cardStyle = theme?.cardStyle ?? "classic";
  // Cores de texto — por padrão (dono não personalizou) se ajustam sozinhas
  // pra ficar legível em cima do fundo do tema; em cima de um card branco
  // (molde "classic"), o padrão continua escuro, já que o card é sempre
  // branco independente da cor de fundo da página.
  const pageTextDefault = readableTextColor(theme?.backgroundColor ?? "#fafafa");
  const categoryTitleColor = theme?.categoryTitleColor ?? pageTextDefault;
  const productTitleColorOnPage = theme?.productTitleColor ?? pageTextDefault;
  const productTitleColorOnCard = theme?.productTitleColor ?? "#171717";
  const descriptionColorOnPage = theme?.descriptionColor ?? pageTextDefault;
  const descriptionColorOnCard = theme?.descriptionColor ?? "#737373";
  const tagTextColor = theme?.tagTextColor ?? "#92400e";
  // chips de categoria, tags de dieta (sem lactose, vegano...) — cor quando
  // NÃO selecionado/ativo (selecionado já usa accentColor)
  const filterTextColor = theme?.filterTextColor ?? pageTextDefault;
  const layoutKey = theme?.layoutKey ?? null;
  // Aparência de chips/títulos varia por layout (Estiloso: caixa alta e
  // ousada; Luxo: centrado e itálico; Clássico: centrado, cor de destaque)
  const sectionIsCentered = layoutKey === "luxo" || layoutKey === "classico";

  return {
    accentColor,
    categoryFont,
    productFont,
    descriptionFont,
    cardStyle,
    pageTextDefault,
    categoryTitleColor,
    productTitleColorOnPage,
    productTitleColorOnCard,
    descriptionColorOnPage,
    descriptionColorOnCard,
    tagTextColor,
    filterTextColor,
    layoutKey,
    sectionIsCentered,
  };
}
