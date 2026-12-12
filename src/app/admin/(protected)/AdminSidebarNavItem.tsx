"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

type NavChild = { href: string; label: string };
type NavItem = { href: string; label: string; children?: NavChild[] };

// Item ativo ganha o pill de gradiente de marca atrás (não só texto —
// antes não tinha destaque nenhum). Sidebar é sempre escura, então o texto
// é sempre sidebar-text/sidebar-text-muted, nunca os tokens genéricos.
//
// `icon` chega já renderizado (JSX), nunca o componente em si — um Server
// Component não pode passar função/componente como prop pra um Client
// Component (só o resultado de renderizar), senão o Next.js quebra com
// "Functions cannot be passed directly to Client Components".
export function AdminSidebarNavItem({ item, icon }: { item: NavItem; icon?: ReactNode }) {
  const pathname = usePathname();
  const isWithinSection = pathname === item.href || pathname.startsWith(`${item.href}/`);
  const [open, setOpen] = useState(isWithinSection);

  // Entrar na seção (por link direto, recarregar a página, etc.) sempre
  // reabre o submenu sozinho — fechar manualmente só vale enquanto o dono
  // continuar fora dela.
  useEffect(() => {
    if (isWithinSection) setOpen(true);
  }, [isWithinSection]);

  if (!item.children || item.children.length === 0) {
    const active = pathname === item.href;
    return (
      <Link
        href={item.href}
        className={`mb-0.5 flex items-center gap-2.5 rounded-full px-3 py-2 text-sm transition-colors ${
          active
            ? "bg-accent-gradient font-bold text-on-accent text-shadow-accent"
            : "text-sidebar-text-muted hover:bg-white/10 hover:text-sidebar-text"
        }`}
      >
        {icon}
        {item.label}
      </Link>
    );
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`mb-0.5 flex w-full items-center justify-between gap-2.5 rounded-full px-3 py-2 text-left text-sm transition-colors ${
          isWithinSection && pathname === item.href
            ? "bg-accent-gradient font-bold text-on-accent text-shadow-accent"
            : "text-sidebar-text-muted hover:bg-white/10 hover:text-sidebar-text"
        }`}
      >
        <span className="flex items-center gap-2.5">
          {icon}
          {item.label}
        </span>
        <span>{open ? "▾" : "▸"}</span>
      </button>
      {open &&
        item.children.map((child) => (
          <Link
            key={child.href}
            href={child.href}
            className={`block rounded-full py-1.5 pl-9 pr-3 text-sm transition-colors ${
              pathname === child.href
                ? "font-semibold text-sidebar-text"
                : "text-sidebar-text-muted hover:text-sidebar-text"
            }`}
          >
            {child.label}
          </Link>
        ))}
    </div>
  );
}
