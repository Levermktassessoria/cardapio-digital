"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

const OPTIONS = [
  { value: "", label: "Todos" },
  { value: "late", label: "Atrasados" },
  { value: "ready", label: "Prontos" },
  { value: "delivered", label: "Concluídos" },
  { value: "cancelled", label: "Cancelados" },
];

export function StatusFilterChips({ brandColor }: { brandColor: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const current = searchParams.get("status") ?? "";

  function setStatus(value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set("status", value);
    else params.delete("status");
    router.push(`${pathname}?${params.toString()}`);
  }

  return (
    <div className="flex flex-wrap gap-2">
      {OPTIONS.map((opt) => (
        <button
          key={opt.value}
          onClick={() => setStatus(opt.value)}
          className={`rounded-full border px-3 py-1.5 text-sm font-medium ${
            current === opt.value ? "" : "border-border text-text-muted"
          }`}
          style={current === opt.value ? { backgroundColor: brandColor, borderColor: brandColor, color: "white" } : undefined}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
