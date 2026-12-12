"use client";

import { useState } from "react";
import { saveBusinessHours, updateWhatsappNumber, type BusinessHoursInput } from "@/lib/actions/business-hours";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";

type Interval = { startTime: string; endTime: string };

// Segunda primeiro (igual o resto do app já ordena dia da semana pra
// exibição), domingo por último — dayOfWeek continua 0=domingo..6=sábado
// por baixo (igual Date.getDay()), isso aqui é só a ordem de exibição.
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];
const DAY_LABELS: Record<number, string> = {
  0: "Domingo",
  1: "Segunda",
  2: "Terça",
  3: "Quarta",
  4: "Quinta",
  5: "Sexta",
  6: "Sábado",
};

function groupByDay(hours: { dayOfWeek: number; startTime: string; endTime: string }[]): Record<number, Interval[]> {
  const grouped: Record<number, Interval[]> = {};
  for (const day of DAY_ORDER) grouped[day] = [];
  for (const h of hours) {
    grouped[h.dayOfWeek] = grouped[h.dayOfWeek] ?? [];
    grouped[h.dayOfWeek].push({ startTime: h.startTime, endTime: h.endTime });
  }
  return grouped;
}

export function HorariosClient({
  initialHours,
  initialWhatsappNumber,
}: {
  initialHours: { dayOfWeek: number; startTime: string; endTime: string }[];
  initialWhatsappNumber: string;
}) {
  const [byDay, setByDay] = useState(() => groupByDay(initialHours));
  const [whatsappNumber, setWhatsappNumber] = useState(initialWhatsappNumber);
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function addInterval(day: number) {
    setByDay((prev) => ({ ...prev, [day]: [...prev[day], { startTime: "12:00", endTime: "15:00" }] }));
  }

  function removeInterval(day: number, index: number) {
    setByDay((prev) => ({ ...prev, [day]: prev[day].filter((_, i) => i !== index) }));
  }

  function updateInterval(day: number, index: number, field: "startTime" | "endTime", value: string) {
    setByDay((prev) => ({
      ...prev,
      [day]: prev[day].map((interval, i) => (i === index ? { ...interval, [field]: value } : interval)),
    }));
  }

  async function save() {
    setPending(true);
    setSaved(false);
    setError(null);

    const rows: BusinessHoursInput[] = DAY_ORDER.flatMap((day) =>
      byDay[day].map((interval) => ({ dayOfWeek: day, ...interval }))
    );

    const [hoursRes] = await Promise.all([saveBusinessHours(rows), updateWhatsappNumber(whatsappNumber)]);
    setPending(false);
    if (!hoursRes.ok) {
      setError(hoursRes.error);
      return;
    }
    setSaved(true);
  }

  return (
    <div className="max-w-xl space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-text">Horário de funcionamento</h1>
        <p className="mt-1 text-sm text-text-muted">
          Usado pra validar o horário de retirada que o cliente escolhe no takeaway — diferente do texto livre em
          Configurações, que é só pra mostrar na tela.
        </p>
      </div>

      <Card className="space-y-3">
        {DAY_ORDER.map((day) => (
          <div key={day} className="border-b border-border pb-3 last:border-0 last:pb-0">
            <p className="mb-2 text-sm font-medium text-text">{DAY_LABELS[day]}</p>
            <div className="space-y-2">
              {byDay[day].map((interval, index) => (
                <div key={index} className="flex items-center gap-2">
                  <input
                    type="time"
                    value={interval.startTime}
                    onChange={(e) => updateInterval(day, index, "startTime", e.target.value)}
                    className="rounded-lg border border-border-input bg-surface px-2 py-1.5 text-sm text-text"
                  />
                  <span className="text-sm text-text-muted">até</span>
                  <input
                    type="time"
                    value={interval.endTime}
                    onChange={(e) => updateInterval(day, index, "endTime", e.target.value)}
                    className="rounded-lg border border-border-input bg-surface px-2 py-1.5 text-sm text-text"
                  />
                  <button
                    type="button"
                    onClick={() => removeInterval(day, index)}
                    className="touch-manipulation text-xs text-danger hover:underline"
                  >
                    Remover
                  </button>
                </div>
              ))}
              {byDay[day].length === 0 && <p className="text-xs text-text-muted">Fechado</p>}
            </div>
            <button
              type="button"
              onClick={() => addInterval(day)}
              className="mt-2 touch-manipulation text-xs text-text-muted hover:underline"
            >
              + Intervalo (ex: separar almoço e jantar)
            </button>
          </div>
        ))}
      </Card>

      <Card>
        <Input
          label="Número de WhatsApp (com código do país)"
          value={whatsappNumber}
          onChange={(e) => setWhatsappNumber(e.target.value)}
          placeholder="Ex: +351912345678"
        />
        <p className="mt-1 text-xs text-text-muted">
          Usado pro cliente mandar o resumo do pedido de takeaway direto pro seu WhatsApp, depois de confirmar.
        </p>
      </Card>

      <div>
        <Button onClick={save} loading={pending}>
          {pending ? "Guardando..." : "Guardar"}
        </Button>
        {saved && <span className="ml-2 text-sm text-success">Guardado!</span>}
        {error && <p className="mt-2 text-sm text-danger">{error}</p>}
      </div>
    </div>
  );
}
