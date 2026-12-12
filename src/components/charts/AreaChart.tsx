"use client";

import { useState } from "react";

type Point = { label: string; value: number };

const WIDTH = 800;
const PAD_TOP = 16;
const PAD_BOTTOM = 28;
const PAD_X = 8;
const GRID_LINES = 4;

function buildSmoothPath(pts: { x: number; y: number }[]) {
  if (pts.length === 0) return "";
  if (pts.length === 1) return `M ${pts[0].x},${pts[0].y} L ${pts[0].x},${pts[0].y}`;
  let d = `M ${pts[0].x},${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const midX = (p0.x + p1.x) / 2;
    const midY = (p0.y + p1.y) / 2;
    d += ` Q ${p0.x},${p0.y} ${midX},${midY}`;
  }
  const last = pts[pts.length - 1];
  d += ` L ${last.x},${last.y}`;
  return d;
}

// Gráfico de área maior e mais bonito, gradiente de marca sob a linha —
// decora o topo do Dashboard. SVG puro (sem lib de gráfico, mesmo
// espírito dos outros gráficos do projeto), com tooltip ao passar o mouse.
export function AreaChart({
  points,
  height = 240,
  formatValue = (v: number) => String(v),
}: {
  points: Point[];
  height?: number;
  formatValue?: (v: number) => string;
}) {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const gradientId = "area-chart-gradient";

  if (points.length === 0) {
    return <p className="text-sm text-text-muted">Sem dados nesse período.</p>;
  }

  const max = Math.max(1, ...points.map((p) => p.value));
  const plotHeight = height - PAD_TOP - PAD_BOTTOM;
  const xStep = points.length > 1 ? (WIDTH - PAD_X * 2) / (points.length - 1) : 0;

  // Com um ponto só (ex.: período "Hoje"), não tem pra onde desenhar uma
  // linha — centraliza o ponto/rótulo em vez de grudar na borda esquerda
  // (senão o texto do rótulo fica cortado, colado no x=0).
  const coords =
    points.length === 1
      ? [{ x: WIDTH / 2, y: PAD_TOP + (1 - points[0].value / max) * plotHeight }]
      : points.map((p, i) => ({
          x: PAD_X + i * xStep,
          y: PAD_TOP + (1 - p.value / max) * plotHeight,
        }));

  const linePath = buildSmoothPath(coords);
  const areaPath = `${linePath} L ${coords[coords.length - 1].x},${PAD_TOP + plotHeight} L ${coords[0].x},${PAD_TOP + plotHeight} Z`;

  const labelEvery = Math.max(1, Math.ceil(points.length / 10));
  const hovered = hoverIndex !== null ? points[hoverIndex] : null;
  const hoveredCoord = hoverIndex !== null ? coords[hoverIndex] : null;

  return (
    <div className="relative w-full" style={{ height }}>
      <svg
        viewBox={`0 0 ${WIDTH} ${height}`}
        preserveAspectRatio="none"
        className="h-full w-full"
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const relX = ((e.clientX - rect.left) / rect.width) * WIDTH;
          const idx = Math.max(0, Math.min(points.length - 1, Math.round((relX - PAD_X) / (xStep || 1))));
          setHoverIndex(idx);
        }}
        onMouseLeave={() => setHoverIndex(null)}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-accent-end)" stopOpacity="0.35" />
            <stop offset="100%" stopColor="var(--color-accent-end)" stopOpacity="0" />
          </linearGradient>
        </defs>

        {Array.from({ length: GRID_LINES + 1 }).map((_, i) => {
          const y = PAD_TOP + (plotHeight / GRID_LINES) * i;
          return (
            <line
              key={i}
              x1={0}
              x2={WIDTH}
              y1={y}
              y2={y}
              stroke="var(--color-border)"
              strokeWidth={1}
              vectorEffect="non-scaling-stroke"
            />
          );
        })}

        <path d={areaPath} fill={`url(#${gradientId})`} stroke="none" />
        <path
          d={linePath}
          fill="none"
          stroke="url(#area-chart-line-gradient)"
          strokeWidth={3}
          vectorEffect="non-scaling-stroke"
        />
        {/* Um ponto só (ex.: período "Hoje") não forma linha nenhuma — sem
            isso o card fica vazio, só com as linhas de grade. */}
        {coords.length === 1 && <circle cx={coords[0].x} cy={coords[0].y} r={6} fill="var(--color-accent-end)" />}
        <linearGradient id="area-chart-line-gradient" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="var(--color-accent-start)" />
          <stop offset="100%" stopColor="var(--color-accent-end)" />
        </linearGradient>

        {/* Marquinha vertical ligando cada rótulo de data ao ponto exato da
            curva acima dele — sem isso, numa linha contínua, fica difícil
            saber com certeza qual dia cada rótulo representa. */}
        {points.map((p, i) =>
          i % labelEvery === 0 ? (
            <line
              key={`tick-${p.label}-${i}`}
              x1={coords[i].x}
              x2={coords[i].x}
              y1={PAD_TOP + plotHeight}
              y2={PAD_TOP + plotHeight + 4}
              stroke="var(--color-border-input)"
              strokeWidth={1}
              vectorEffect="non-scaling-stroke"
            />
          ) : null
        )}

        {hoveredCoord && (
          <>
            <line
              x1={hoveredCoord.x}
              x2={hoveredCoord.x}
              y1={PAD_TOP}
              y2={height - 8}
              stroke="var(--color-accent-end)"
              strokeWidth={1}
              strokeDasharray="4 4"
              vectorEffect="non-scaling-stroke"
            />
            <circle cx={hoveredCoord.x} cy={hoveredCoord.y} r={5} fill="var(--color-accent-end)" />
          </>
        )}

        {points.map((p, i) =>
          i % labelEvery === 0 ? (
            <text
              key={p.label + i}
              x={coords[i].x}
              y={height - 8}
              fontSize={11}
              textAnchor="middle"
              fontWeight={hoverIndex === i ? 700 : 400}
              fill={hoverIndex === i ? "var(--color-accent-end)" : "var(--color-text-muted)"}
            >
              {p.label}
            </text>
          ) : null
        )}
      </svg>

      {hovered && hoveredCoord && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs shadow-pop"
          style={{
            left: `${(hoveredCoord.x / WIDTH) * 100}%`,
            top: `${Math.max(0, (hoveredCoord.y / height) * 100 - 4)}%`,
          }}
        >
          <p className="font-medium text-text">{formatValue(hovered.value)}</p>
          <p className="text-text-muted">{hovered.label}</p>
        </div>
      )}
    </div>
  );
}
