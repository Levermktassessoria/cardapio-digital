import { readableTextColor } from "@/lib/color";

// Estilo das telas de "aguardando"/"pedir acesso" do cliente (pedir acesso
// à mesa, confirmação/acompanhamento de pedido de takeaway) — editado na
// página de Boas-vindas do admin. Sem personalização, cai pra brandColor
// (igual welcomeBackgroundColor) em vez de fundo branco fixo, que sumia
// com logo branca.
export function resolveWaitingScreenStyle(restaurant: {
  waitingBackgroundColor: string | null;
  waitingButtonColor: string;
  brandColor: string;
}) {
  const backgroundColor = restaurant.waitingBackgroundColor || restaurant.brandColor;
  const textColor = readableTextColor(backgroundColor);
  const buttonColor = restaurant.waitingButtonColor;
  const buttonTextColor = readableTextColor(buttonColor);
  return { backgroundColor, textColor, buttonColor, buttonTextColor };
}
