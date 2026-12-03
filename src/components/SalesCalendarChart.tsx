"use client";

import { useState } from "react";

type Dish = { name: string; qty: number };
type HourSlot = { hour: number; qty: number; dishes: Dish[] };
type DayBucket = {
  dateKey: string;
  dayLabel: string;
  weekdayShort: string;
  total: number;
  hours: HourSlot[];
};

const BAR_AREA_HEIGHT = 110;
const GROUP_WIDTH = 150;

export function SalesCalendarChart({ days, brandColor }: { days: DayBucket[]; brandColor: string }) {
  const [selected, setSelected] = useState<{ day: DayBucket; hour: HourSlot } | null>(null);

  const globalMax = Math.max(1, ...days.flatMap((d) => d.hours.map((h) => h.qty)));
  const barWidth = GROUP_WIDTH / 24 - 1;

  if (days.length === 0) {
    return <p className="text-sm text-neutral-500">Sem pedidos nesse período.</p>;
  }

  return (
    <>
      <div className="overflow-x-auto pb-1">
        <div className="flex gap-4">
          {days.map((day) => (
            <div key={day.dateKey} className="shrink-0" style={{ width: GROUP_WIDTH }}>
              <div className="flex items-end gap-px" style={{ height: BAR_AREA_HEIGHT }}>
                {day.hours.map((h) => {
                  const barHeight = (h.qty / globalMax) * (BAR_AREA_HEIGHT - 6);
                  const clickable = h.dishes.length > 0;
                  return (
                    <button
                      key={h.hour}
                      type="button"
                      disabled={!clickable}
                      onClick={() => setSelected({ day, hour: h })}
                      title={`${String(h.hour).padStart(2, "0")}h: ${h.qty} vendido${h.qty === 1 ? "" : "s"}`}
                      className={clickable ? "cursor-pointer" : "cursor-default"}
                      style={{
                        width: barWidth,
                        height: Math.max(barHeight, h.qty > 0 ? 2 : 1),
                        backgroundColor: brandColor,
                        opacity: h.qty === 0 ? 0.08 : 0.75,
                        borderRadius: 1,
                      }}
                    />
                  );
                })}
              </div>
              <div className="mt-1 text-center">
                <p className="text-[11px] font-medium text-neutral-700">
                  {day.weekdayShort} {day.dayLabel}
                </p>
                <p className="text-[10px] text-neutral-400">{day.total} vendido{day.total === 1 ? "" : "s"}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {selected && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setSelected(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-start justify-between">
              <div>
                <p className="font-medium text-neutral-900">
                  {selected.day.weekdayShort}, {selected.day.dayLabel} às {String(selected.hour.hour).padStart(2, "0")}h
                </p>
                <p className="text-xs text-neutral-500">
                  {selected.hour.qty} item{selected.hour.qty === 1 ? "" : "s"} vendido{selected.hour.qty === 1 ? "" : "s"} nesse horário
                </p>
              </div>
              <button onClick={() => setSelected(null)} className="text-neutral-500">
                ✕
              </button>
            </div>
            <ol className="space-y-1.5">
              {selected.hour.dishes.map((dish, i) => (
                <li key={`${dish.name}-${i}`} className="flex items-center justify-between text-sm">
                  <span className="pr-2">
                    {i + 1}. {dish.name}
                  </span>
                  <span className="shrink-0 font-medium">{dish.qty}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </>
  );
}
