import { Mountains_of_Christmas, Playfair_Display, Baloo_2, Fredoka, Lora } from "next/font/google";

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

const easterSoft = Baloo_2({
  subsets: ["latin"],
  weight: "700",
  variable: "--font-easter-soft",
});

const carnivalFun = Fredoka({
  subsets: ["latin"],
  weight: "600",
  variable: "--font-carnival-fun",
});

const serifBody = Lora({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-serif-body",
});

// Chave guardada em MenuTheme (categoryTitleFont/productTitleFont/
// descriptionFont) — "default" usa a fonte normal do resto do painel
// (nenhuma classe extra).
export const HEADING_FONTS: Record<string, { className: string; label: string }> = {
  default: { className: "", label: "Padrão do sistema" },
  christmas_script: { className: christmasScript.className, label: "Natalina (Mountains of Christmas)" },
  new_year_elegant: { className: newYearElegant.className, label: "Elegante (Playfair Display)" },
  easter_soft: { className: easterSoft.className, label: "Suave e arredondada (Baloo 2)" },
  carnival_fun: { className: carnivalFun.className, label: "Divertida (Fredoka)" },
  serif_body: { className: serifBody.className, label: "Serifada clássica (Lora)" },
};

export function headingFontClassName(key: string): string {
  return HEADING_FONTS[key]?.className ?? "";
}
