"use client";

import { forwardRef } from "react";
import { Loader2 } from "lucide-react";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

const SIZE_CLASSES: Record<Size, string> = {
  sm: "h-8 px-3 text-xs",
  md: "h-10 px-4 text-sm",
  lg: "h-12 px-5 text-base",
};

// Variantes direto do spec (replica/design/components.md) — pill sempre,
// primary carrega o gradiente de marca + a mitigação de contraste
// (font-bold + text-shadow-accent) porque a ponta clara do gradiente
// sozinha não dá contraste suficiente pra texto branco.
const VARIANT_CLASSES: Record<Variant, string> = {
  primary: "bg-accent-gradient text-on-accent font-bold text-shadow-accent hover:brightness-110",
  secondary: "border-2 border-accent-start text-accent-start bg-transparent hover:bg-accent-start/10",
  ghost: "text-text hover:bg-surface",
  danger: "bg-danger text-on-accent font-semibold hover:brightness-110",
};

export const Button = forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: Variant;
    size?: Size;
    loading?: boolean;
  }
>(function Button({ variant = "primary", size = "md", loading = false, disabled, className = "", children, ...props }, ref) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`inline-flex touch-manipulation items-center justify-center gap-1.5 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-end focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-40 ${SIZE_CLASSES[size]} ${VARIANT_CLASSES[variant]} ${className}`}
      {...props}
    >
      {loading && <Loader2 size={14} className="animate-spin" />}
      {children}
    </button>
  );
});
