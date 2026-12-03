"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

type NavChild = { href: string; label: string };
type NavItem = { href: string; label: string; children?: NavChild[] };

export function AdminSidebarNavItem({ item }: { item: NavItem }) {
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
    return (
      <Link href={item.href} className="block rounded-lg px-3 py-2 text-sm text-neutral-700 hover:bg-neutral-100">
        {item.label}
      </Link>
    );
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm text-neutral-700 hover:bg-neutral-100"
      >
        {item.label}
        <span className="text-neutral-400">{open ? "▾" : "▸"}</span>
      </button>
      {open &&
        item.children.map((child) => (
          <Link
            key={child.href}
            href={child.href}
            className={`block rounded-lg py-1.5 pl-7 pr-3 text-sm hover:bg-neutral-100 ${
              pathname === child.href ? "font-medium text-neutral-900" : "text-neutral-500"
            }`}
          >
            {child.label}
          </Link>
        ))}
    </div>
  );
}
