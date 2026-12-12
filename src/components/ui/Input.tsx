"use client";

import { forwardRef } from "react";

// Campo de texto padrão do admin — label (opcional) + input, sempre nos
// tokens de cor (nunca border/bg/text crus). Usado em todo formulário
// simples; formulários com necessidades próprias (ex. textarea, select)
// seguem o mesmo padrão de classes na mão.
export const Input = forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement> & { label?: string }
>(function Input({ label, id, className = "", ...props }, ref) {
  const field = (
    <input
      ref={ref}
      id={id}
      className={`w-full rounded-lg border border-border-input bg-surface px-3 py-2 text-sm text-text placeholder:text-text-muted ${className}`}
      {...props}
    />
  );
  if (!label) return field;
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm text-text-muted">
        {label}
      </label>
      {field}
    </div>
  );
});
