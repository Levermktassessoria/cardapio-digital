// Cookies do fluxo público de takeaway — sempre namespaced por slug do
// restaurante, pra não misturar carrinho/cadastro se o mesmo navegador for
// usado pra pedir em dois restaurantes diferentes.
export function takeawayCartCookieName(slug: string) {
  return `tw_cart_${slug}`;
}

export function takeawayCustomerCookieName(slug: string) {
  return `tw_customer_${slug}`;
}

// secure:false em dev (localhost é http simples) — em produção a Vercel
// sempre serve https, então fica seguro de verdade lá.
export const TAKEAWAY_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: 60 * 60 * 24 * 30, // 30 dias
};
