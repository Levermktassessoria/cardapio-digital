"use client";

import { useState } from "react";

type HourBucket = { hour: number; qty: number };

export function HourlySalesChart({ data, brandColor }: { data: HourBucket[]; brandColor: string }) {
  const [hovered, setHovered] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.qty));

  const width = 720;
  const height = 180;
  const barGap = 3;
  const barWidth = width / 24 - barGap;

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${width} ${height + 24}`} className="w-full" role="img" aria-label="Vendas por hora do dia">
        <line x1={0} y1={height} x2={width} y2={height} stroke="#e5e5e5" strokeWidth={1} />
        {data.map((d, i) => {
          const barHeight = (d.qty / max) * (height - 8);
          const x = i * (barWidth + barGap);
          const y = height - barHeight;
          const isHovered = hovered === i;
          return (
            <g key={d.hour}>
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={Math.max(barHeight, d.qty > 0 ? 2 : 0)}
                rx={3}
                fill={brandColor}
                opacity={d.qty === 0 ? 0.08 : isHovered ? 1 : 0.75}
                onMouseEnter={() => setHovered(i)}
                onMouseLeave={() => setHovered(null)}
              />
              {d.qty === 0 && <rect x={x} y={height - 2} width={barWidth} height={2} rx={1} fill={brandColor} opacity={0.15} />}
              {i % 3 === 0 && (
                <text x={x + barWidth / 2} y={height + 16} textAnchor="middle" fontSize="10" fill="#737373">
                  {String(d.hour).padStart(2, "0")}h
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {hovered !== null && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-full rounded-lg bg-neutral-900 px-2 py-1 text-xs text-white"
          style={{
            left: `${((hovered * (barWidth + barGap) + barWidth / 2) / width) * 100}%`,
            top: `${(((height - (data[hovered].qty / max) * (height - 8)) / (height + 24)) * 100) - 2}%`,
          }}
        >
          {String(data[hovered].hour).padStart(2, "0")}h: {data[hovered].qty} vendidos
        </div>
      )}
    </div>
  );
}
