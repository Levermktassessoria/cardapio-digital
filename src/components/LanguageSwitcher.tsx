"use client";

import { useState } from "react";
import { ALL_LANGUAGES, type Lang } from "@/lib/i18n";

export function LanguageSwitcher({
  lang,
  available,
  onChange,
}: {
  lang: Lang;
  available: Lang[];
  onChange: (lang: Lang) => void;
}) {
  const [open, setOpen] = useState(false);
  if (available.length <= 1) return null;
  const current = ALL_LANGUAGES.find((l) => l.code === lang);

  return (
    <div className="absolute right-3 top-3 z-40">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1 rounded-full bg-black/40 px-2.5 py-1.5 text-sm text-white backdrop-blur"
      >
        <span>{current?.flag}</span>
        <span className="text-xs">▾</span>
      </button>
      {open && (
        <div className="absolute right-0 top-10 overflow-hidden rounded-xl bg-white shadow-lg">
          {available.map((code) => {
            const l = ALL_LANGUAGES.find((x) => x.code === code)!;
            return (
              <button
                key={code}
                onClick={() => {
                  onChange(code);
                  setOpen(false);
                }}
                className={`flex w-full items-center gap-2 px-4 py-2 text-left text-sm hover:bg-neutral-50 ${
                  code === lang ? "font-semibold text-neutral-900" : "text-neutral-600"
                }`}
              >
                <span>{l.flag}</span>
                {l.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
