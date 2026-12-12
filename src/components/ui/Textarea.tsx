"use client";

import { forwardRef } from "react";

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: string }
>(function Textarea({ label, id, className = "", ...props }, ref) {
  const field = (
    <textarea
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
