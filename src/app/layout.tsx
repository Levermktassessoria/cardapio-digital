import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { AuthProvider } from "./AuthProvider";

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
});
const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
  weight: "100 900",
});

export const metadata: Metadata = {
  title: "Cardápio Digital",
  description: "Cardápio digital com pedidos direto pra cozinha e balcão",
};

// Decide claro/escuro ANTES do React hidratar — sem isso, a página sempre
// nasce clara por um instante e "pisca" pro escuro depois que o JS roda.
// Só afeta o admin (ver ThemeToggle.tsx); o cardápio público não lê
// nenhuma dessas variáveis, então a classe .dark aqui nunca muda a cara
// dele, mesmo compartilhando o mesmo <html>.
const themeInitScript = `
(function () {
  try {
    var stored = localStorage.getItem("cardapio-admin-theme");
    var dark = stored ? stored === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
    if (dark) document.documentElement.classList.add("dark");
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
