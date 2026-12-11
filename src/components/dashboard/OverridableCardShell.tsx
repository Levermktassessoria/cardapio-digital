"use client";

import { Maximize2 } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { DatePickerPopover } from "@/components/ui/DatePickerPopover";

// Casca visual (header + corpo + modal ampliado) compartilhada pelos 6
// cards com seletor de data próprio — cada um chama `useOverridableCard` e
// passa o conteúdo já renderizado aqui dentro (um Client Component
// passando ReactNode pra outro Client Component é normal; o que não pode é
// uma função vinda de um Server Component).
export function OverridableCardShell({
  title,
  description,
  from,
  to,
  onChange,
  isOverridden,
  onFollowPage,
  expanded,
  onExpandChange,
  loading,
  children,
}: {
  title: string;
  description?: string;
  from: string;
  to: string;
  onChange: (from: string, to: string) => void;
  isOverridden: boolean;
  onFollowPage: () => void;
  expanded: boolean;
  onExpandChange: (expanded: boolean) => void;
  loading: boolean;
  children: React.ReactNode;
}) {
  const datePicker = (
    <DatePickerPopover from={from} to={to} onChange={onChange} isOverridden={isOverridden} onFollowPage={onFollowPage} />
  );

  return (
    <Card>
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <h2 className="font-medium text-text">{title}</h2>
          {description && <p className="text-xs text-text-muted">{description}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {datePicker}
          <button
            type="button"
            onClick={() => onExpandChange(true)}
            aria-label="Ampliar"
            className="flex h-7 w-7 items-center justify-center rounded-full border border-border text-text-muted hover:bg-bg"
          >
            <Maximize2 size={13} />
          </button>
        </div>
      </div>
      <div className={loading ? "opacity-50 transition-opacity" : "transition-opacity"}>{children}</div>

      <Modal open={expanded} onClose={() => onExpandChange(false)}>
        <div className="mb-4 flex items-start justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-text">{title}</h2>
            {description && <p className="text-sm text-text-muted">{description}</p>}
          </div>
          {datePicker}
        </div>
        <div className={loading ? "opacity-50 transition-opacity" : "transition-opacity"}>{children}</div>
      </Modal>
    </Card>
  );
}
