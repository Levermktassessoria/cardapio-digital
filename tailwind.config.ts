import type { Config } from "tailwindcss";

// Design system do admin (ver replica/design/tokens.json e components.md) —
// papéis semânticos mapeados pra CSS vars, nunca hex cru nas classes.
// Valores claro/escuro vivem em src/app/globals.css (:root / .dark);
// trocar de tema é só trocar a classe .dark na raiz, cada token já sabe
// qual cor usar sozinho.
const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",

        bg: "var(--color-bg)",
        surface: "var(--color-surface)",
        sidebar: "var(--color-sidebar)",
        "sidebar-text": "var(--color-sidebar-text)",
        "sidebar-text-muted": "var(--color-sidebar-text-muted)",
        border: "var(--color-border)",
        "border-input": "var(--color-border-input)",
        text: "var(--color-text)",
        "text-muted": "var(--color-text-muted)",
        "accent-start": "var(--color-accent-start)",
        "accent-end": "var(--color-accent-end)",
        "on-accent": "var(--color-on-accent)",
        danger: "var(--color-danger)",
        success: "var(--color-success)",
        warning: "var(--color-warning)",
      },
      boxShadow: {
        card: "0 1px 2px rgba(0,0,0,.04), 0 1px 3px rgba(0,0,0,.08)",
        pop: "0 12px 32px rgba(0,0,0,.18)",
      },
    },
  },
  plugins: [],
};
export default config;
