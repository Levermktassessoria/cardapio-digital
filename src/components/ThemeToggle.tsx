"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

const STORAGE_KEY = "cardapio-admin-theme";

// Script embutido no <body> (ver src/app/layout.tsx) já aplica a classe
// certa ANTES da hidratação — aqui só sincroniza o estado do botão com o
// que já está na página, nunca decide o tema sozinho de novo (evitaria
// duplicar a lógica e arriscar os dois discordarem).
export function ThemeToggle() {
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    setIsDark(document.documentElement.classList.contains("dark"));
  }, []);

  function toggle() {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem(STORAGE_KEY, next ? "dark" : "light");
    } catch {
      // localStorage indisponível — o toggle ainda funciona nesta visita,
      // só não persiste pra próxima
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={isDark ? "Mudar para modo claro" : "Mudar para modo escuro"}
      className="flex h-9 w-9 items-center justify-center rounded-full border border-border text-text-muted hover:bg-surface"
    >
      {isDark ? <Sun size={16} /> : <Moon size={16} />}
    </button>
  );
}

export const THEME_STORAGE_KEY = STORAGE_KEY;
