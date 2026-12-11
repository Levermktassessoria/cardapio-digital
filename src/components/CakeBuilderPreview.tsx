"use client";

// Ilustração SVG do bolo sendo montado — puramente CSS (sem lib de
// animação). Os 5 "andares" ficam sempre montados no DOM, cada um na sua
// posição final fixa (índice 0 = base, 4 = topo) — só opacidade/deslocamento
// mudam com tierCount, o que permite empilhar/desempilhar com transição em
// vez de "pular" (montar/desmontar nó não anima). O topo de confeitagem
// (sabor) é o único elemento que precisa se mover de verdade, pra
// acompanhar qual andar está visível no topo agora.

const TIER_HEIGHT = 38;
const TIER_WIDTHS = [170, 150, 130, 110, 90];
const BASE_Y = 292;
const MAX_TIERS = TIER_WIDTHS.length;

export type CakeBuilderPreviewProps = {
  massaColor?: string | null;
  recheioColor?: string | null;
  tierCount?: number | null;
  scale?: number | null;
  saborColor?: string | null;
  saborImageUrl?: string | null;
  accentColor: string;
};

export function CakeBuilderPreview({
  massaColor,
  recheioColor,
  tierCount,
  scale,
  saborColor,
  saborImageUrl,
  accentColor,
}: CakeBuilderPreviewProps) {
  const visibleTiers = Math.min(MAX_TIERS, Math.max(1, tierCount ?? 1));
  const clampedScale = Math.min(1.3, Math.max(0.7, scale ?? 1));
  const massaFill = massaColor ?? accentColor;
  const recheioFill = recheioColor ?? accentColor;
  const saborFill = saborColor ?? accentColor;

  const topTierTop = BASE_Y - visibleTiers * TIER_HEIGHT;
  const topTierWidth = TIER_WIDTHS[visibleTiers - 1];

  return (
    <svg viewBox="0 0 300 320" className="h-56 w-full sm:h-64" role="img" aria-label="Pré-visualização do bolo">
      <defs>
        <clipPath id="cake-frosting-clip">
          <path d={`M ${150 - topTierWidth / 2} ${topTierTop + 8} q ${topTierWidth / 2} -16 ${topTierWidth} 0 l 0 10 l -${topTierWidth} 0 Z`} />
        </clipPath>
      </defs>

      {/* prato — estático, decorativo */}
      <ellipse cx={150} cy={300} rx={100} ry={13} fill="#e5e5e5" />
      <ellipse cx={150} cy={298} rx={100} ry={13} fill="#f5f5f5" stroke="#d4d4d4" />

      {/* grupo escalado — "tamanho" muda a escala de tudo, exceto o prato */}
      <g style={{ transform: `scale(${clampedScale})`, transformOrigin: "150px 300px", transition: "transform 500ms ease" }}>
        {Array.from({ length: MAX_TIERS }).map((_, index) => {
          const visible = index < visibleTiers;
          const width = TIER_WIDTHS[index];
          const topY = BASE_Y - (index + 1) * TIER_HEIGHT;
          return (
            <g
              key={index}
              style={{
                opacity: visible ? 1 : 0,
                transform: `translateY(${visible ? 0 : 14}px)`,
                transition: "transform 500ms ease, opacity 400ms ease",
              }}
            >
              <rect
                x={150 - width / 2}
                y={topY}
                width={width}
                height={TIER_HEIGHT}
                rx={10}
                fill={massaFill}
                style={{ transition: "fill 400ms ease" }}
              />
              <rect
                x={150 - (width - 10) / 2}
                y={topY + TIER_HEIGHT / 2 - 3}
                width={width - 10}
                height={6}
                rx={3}
                fill={recheioFill}
                style={{ transition: "fill 400ms ease" }}
              />
            </g>
          );
        })}

        {/* topo de confeitagem — recalcula posição conforme qual andar está
            visível no topo agora; a cor sempre anima, a textura (se tiver)
            troca seca (CSS não cross-fadeia href de imagem) */}
        <g>
          <path
            d={`M ${150 - topTierWidth / 2} ${topTierTop + 8} q ${topTierWidth / 2} -16 ${topTierWidth} 0 l 0 10 l -${topTierWidth} 0 Z`}
            fill={saborFill}
            style={{ transition: "fill 400ms ease" }}
          />
          {saborImageUrl && (
            <image
              href={saborImageUrl}
              x={150 - topTierWidth / 2}
              y={topTierTop - 10}
              width={topTierWidth}
              height={28}
              clipPath="url(#cake-frosting-clip)"
              preserveAspectRatio="xMidYMid slice"
            />
          )}
          <circle cx={150 - topTierWidth / 4} cy={topTierTop} r={3} fill="#fff" opacity={0.85} />
          <circle cx={150} cy={topTierTop - 4} r={3} fill="#fff" opacity={0.85} />
          <circle cx={150 + topTierWidth / 4} cy={topTierTop} r={3} fill="#fff" opacity={0.85} />
        </g>
      </g>
    </svg>
  );
}
