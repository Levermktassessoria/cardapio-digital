// Pra texto sempre legível em cima de uma cor que o dono escolhe livremente
// (fundo do cardápio, faixas, etc.) — preto em cores claras, branco em
// cores escuras. Usado como cor "automática" quando o dono não escolhe uma
// cor de texto customizada.
export function readableTextColor(hex: string): string {
  const r = parseInt(hex.slice(1, 3), 16) || 0;
  const g = parseInt(hex.slice(3, 5), 16) || 0;
  const b = parseInt(hex.slice(5, 7), 16) || 0;
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.6 ? "#1a1a1a" : "#ffffff";
}
