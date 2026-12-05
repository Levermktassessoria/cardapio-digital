import localFont from "next/font/local";

// Fontes hospedadas localmente em src/fonts (baixadas do Google Fonts) em vez
// de next/font/google, que faz uma busca ao vivo no Google durante o build —
// essa busca às vezes falha de forma intermitente na Vercel (erro
// "Cannot read properties of null" no loader do next/font), derrubando o
// build de produção mesmo sem nenhuma mudança no código. Hospedando os
// arquivos .woff2 no próprio repositório, o build deixa de depender dessa
// chamada externa.

const christmasScript = localFont({
  src: [{ path: "../fonts/mountains-of-christmas/700-normal.woff2", weight: "700", style: "normal" }],
  variable: "--font-christmas-script",
  display: "swap",
});

const newYearElegant = localFont({
  src: [{ path: "../fonts/playfair-display/700-italic.woff2", weight: "700", style: "italic" }],
  variable: "--font-new-year-elegant",
  display: "swap",
});

const easterSoft = localFont({
  src: [{ path: "../fonts/baloo-2/700-normal.woff2", weight: "700", style: "normal" }],
  variable: "--font-easter-soft",
  display: "swap",
});

const carnivalFun = localFont({
  src: [{ path: "../fonts/fredoka/600-normal.woff2", weight: "600", style: "normal" }],
  variable: "--font-carnival-fun",
  display: "swap",
});

const serifBody = localFont({
  src: [{ path: "../fonts/lora/400-normal.woff2", weight: "400", style: "normal" }],
  variable: "--font-serif-body",
  display: "swap",
});

// Layout Estiloso — urbano, ousado
const syne = localFont({
  src: [
    { path: "../fonts/syne/600-normal.woff2", weight: "600", style: "normal" },
    { path: "../fonts/syne/700-normal.woff2", weight: "700", style: "normal" },
    { path: "../fonts/syne/800-normal.woff2", weight: "800", style: "normal" },
  ],
  variable: "--font-syne",
  display: "swap",
});
const manrope = localFont({
  src: [
    { path: "../fonts/manrope/400-normal.woff2", weight: "400", style: "normal" },
    { path: "../fonts/manrope/500-normal.woff2", weight: "500", style: "normal" },
    { path: "../fonts/manrope/700-normal.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-manrope",
  display: "swap",
});

// Layout Luxo — sofisticado, calmo
const cormorant = localFont({
  src: [
    { path: "../fonts/cormorant-garamond/500-normal.woff2", weight: "500", style: "normal" },
    { path: "../fonts/cormorant-garamond/600-normal.woff2", weight: "600", style: "normal" },
    { path: "../fonts/cormorant-garamond/500-italic.woff2", weight: "500", style: "italic" },
    { path: "../fonts/cormorant-garamond/600-italic.woff2", weight: "600", style: "italic" },
  ],
  variable: "--font-cormorant",
  display: "swap",
});
const jost = localFont({
  src: [
    { path: "../fonts/jost/300-normal.woff2", weight: "300", style: "normal" },
    { path: "../fonts/jost/400-normal.woff2", weight: "400", style: "normal" },
    { path: "../fonts/jost/500-normal.woff2", weight: "500", style: "normal" },
  ],
  variable: "--font-jost",
  display: "swap",
});

// Layout Clássico — bistrô tradicional
const dmSerif = localFont({
  src: [{ path: "../fonts/dm-serif-display/400-normal.woff2", weight: "400", style: "normal" }],
  variable: "--font-dm-serif",
  display: "swap",
});
const lora = localFont({
  src: [
    { path: "../fonts/lora/400-normal.woff2", weight: "400", style: "normal" },
    { path: "../fonts/lora/600-normal.woff2", weight: "600", style: "normal" },
    { path: "../fonts/lora/400-italic.woff2", weight: "400", style: "italic" },
    { path: "../fonts/lora/600-italic.woff2", weight: "600", style: "italic" },
  ],
  variable: "--font-lora",
  display: "swap",
});

// Faixa cursiva dos temas sazonais (ex.: "Boas Festas")
const greatVibes = localFont({
  src: [{ path: "../fonts/great-vibes/400-normal.woff2", weight: "400", style: "normal" }],
  variable: "--font-great-vibes",
  display: "swap",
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
