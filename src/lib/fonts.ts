import { Mountains_of_Christmas, Playfair_Display } from "next/font/google";

const christmasScript = Mountains_of_Christmas({
  subsets: ["latin"],
  weight: "700",
  variable: "--font-christmas-script",
});

const newYearElegant = Playfair_Display({
  subsets: ["latin"],
  weight: "700",
  style: "italic",
  variable: "--font-new-year-elegant",
});

// Chave guardada em MenuTheme.headingFont — "default" usa a fonte normal do
// resto do painel (nenhuma classe extra).
export const HEADING_FONTS: Record<string, { className: string; label: string }> = {
  default: { className: "", label: "Padrão do sistema" },
  christmas_script: { className: christmasScript.className, label: "Natalina (Mountains of Christmas)" },
  new_year_elegant: { className: newYearElegant.className, label: "Elegante (Playfair Display)" },
};

export function headingFontClassName(key: string): string {
  return HEADING_FONTS[key]?.className ?? "";
}
