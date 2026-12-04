import {
  Mountains_of_Christmas,
  Playfair_Display,
  Baloo_2,
  Fredoka,
  Lora,
  Syne,
  Manrope,
  Cormorant_Garamond,
  Jost,
  DM_Serif_Display,
  Great_Vibes,
} from "next/font/google";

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

// Layout Estiloso — urbano, ousado
const syne = Syne({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-syne",
});
const manrope = Manrope({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-manrope",
});

// Layout Luxo — sofisticado, calmo
const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["500", "600"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
});
const jost = Jost({
  subsets: ["latin"],
  weight: ["300", "400", "500"],
  variable: "--font-jost",
});

// Layout Clássico — bistrô tradicional
const dmSerif = DM_Serif_Display({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-dm-serif",
});
const lora = Lora({
  subsets: ["latin"],
  weight: ["400", "600"],
  style: ["normal", "italic"],
  variable: "--font-lora",
});

// Faixa cursiva dos temas sazonais (ex.: "Boas Festas")
const greatVibes = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-great-vibes",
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
  syne: { className: syne.className, label: "Urbana e ousada (Syne)" },
  manrope: { className: manrope.className, label: "Texto moderno (Manrope)" },
  cormorant: { className: cormorant.className, label: "Elegante itálica (Cormorant Garamond)" },
  jost: { className: jost.className, label: "Texto sofisticado (Jost)" },
  dmSerif: { className: dmSerif.className, label: "Bistrô clássico (DM Serif Display)" },
  lora: { className: lora.className, label: "Texto tradicional (Lora)" },
  greatVibes: { className: greatVibes.className, label: "Cursiva (Great Vibes)" },
};

export function headingFontClassName(key: string): string {
  return HEADING_FONTS[key]?.className ?? "";
}
