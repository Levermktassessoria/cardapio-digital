// Efeitos ambiente por tema — posições/tempos fixos (não aleatórios) pra
// nunca dar mismatch de hidratação entre o HTML do servidor e o do cliente.
// Puramente decorativo: fixed + pointer-events-none, nunca atrapalha clique.

const SNOW_PIECES = [
  { left: "4%", size: 8, duration: 9, delay: 0 },
  { left: "14%", size: 5, duration: 7, delay: 1.5 },
  { left: "24%", size: 10, duration: 11, delay: 3 },
  { left: "36%", size: 6, duration: 8, delay: 0.8 },
  { left: "48%", size: 9, duration: 10, delay: 4 },
  { left: "58%", size: 5, duration: 7.5, delay: 2.2 },
  { left: "68%", size: 8, duration: 9.5, delay: 5 },
  { left: "78%", size: 6, duration: 8.5, delay: 1 },
  { left: "88%", size: 10, duration: 11.5, delay: 3.5 },
  { left: "95%", size: 5, duration: 7, delay: 2 },
];

const ORNAMENTS = [
  { left: "8%", color: "#e11d48", duration: 3.2 },
  { left: "22%", color: "#f8fafc", duration: 3.6 },
  { left: "38%", color: "#16a34a", duration: 2.8 },
  { left: "55%", color: "#e11d48", duration: 3.4 },
  { left: "70%", color: "#eab308", duration: 3 },
  { left: "86%", color: "#f8fafc", duration: 3.8 },
];

const GOLD_CONFETTI = [
  { left: "3%", color: "#d4af37", duration: 6, delay: 0 },
  { left: "13%", color: "#111111", duration: 7.5, delay: 1.2 },
  { left: "23%", color: "#f8fafc", duration: 5.5, delay: 2.4 },
  { left: "35%", color: "#d4af37", duration: 6.8, delay: 0.6 },
  { left: "47%", color: "#111111", duration: 5.8, delay: 3 },
  { left: "59%", color: "#d4af37", duration: 7, delay: 1.8 },
  { left: "70%", color: "#f8fafc", duration: 6.3, delay: 2.9 },
  { left: "81%", color: "#d4af37", duration: 5.6, delay: 0.3 },
  { left: "91%", color: "#111111", duration: 7.2, delay: 1.5 },
];

const COLOR_CONFETTI = [
  { left: "2%", color: "#e11d48", duration: 5.2, delay: 0 },
  { left: "11%", color: "#2563eb", duration: 6.1, delay: 1 },
  { left: "20%", color: "#eab308", duration: 5.6, delay: 2.1 },
  { left: "30%", color: "#16a34a", duration: 6.6, delay: 0.4 },
  { left: "40%", color: "#db2777", duration: 5.4, delay: 2.8 },
  { left: "50%", color: "#2563eb", duration: 6.2, delay: 1.4 },
  { left: "60%", color: "#eab308", duration: 5.8, delay: 3.2 },
  { left: "70%", color: "#e11d48", duration: 6.4, delay: 0.8 },
  { left: "80%", color: "#16a34a", duration: 5.9, delay: 2.4 },
  { left: "90%", color: "#db2777", duration: 6.0, delay: 1.7 },
  { left: "96%", color: "#2563eb", duration: 5.5, delay: 0.2 },
];

const EASTER_PIECES = [
  { left: "6%", emoji: "🥚", size: 20, duration: 10, delay: 0 },
  { left: "18%", emoji: "🌷", size: 18, duration: 8.5, delay: 1.6 },
  { left: "30%", emoji: "🐣", size: 20, duration: 11, delay: 3.1 },
  { left: "42%", emoji: "🥚", size: 16, duration: 9, delay: 0.6 },
  { left: "54%", emoji: "🌷", size: 18, duration: 10.5, delay: 2.4 },
  { left: "66%", emoji: "🐰", size: 20, duration: 12, delay: 4 },
  { left: "78%", emoji: "🥚", size: 18, duration: 9.5, delay: 1.2 },
  { left: "90%", emoji: "🌷", size: 16, duration: 8.8, delay: 2.9 },
];

function Snowfall() {
  return (
    <>
      {SNOW_PIECES.map((p, i) => (
        <span
          key={i}
          className="theme-decor-piece"
          style={{
            left: p.left,
            width: p.size,
            height: p.size,
            borderRadius: "9999px",
            background: "rgba(255,255,255,0.85)",
            boxShadow: "0 0 6px rgba(255,255,255,0.7)",
            animationDuration: `${p.duration}s`,
            animationDelay: `${p.delay}s`,
          }}
        />
      ))}
      {ORNAMENTS.map((o, i) => (
        <span
          key={i}
          className="theme-decor-ornament"
          style={{ left: o.left, animationDuration: `${o.duration}s` }}
        >
          <span className="mx-auto block h-6 w-px bg-white/40" />
          <span
            className="mx-auto -mt-0.5 block h-3.5 w-3.5 rounded-full shadow"
            style={{ background: o.color }}
          />
        </span>
      ))}
    </>
  );
}

function ConfettiRain({ pieces }: { pieces: typeof GOLD_CONFETTI }) {
  return (
    <>
      {pieces.map((p, i) => (
        <span
          key={i}
          className="theme-decor-piece"
          style={{
            left: p.left,
            width: 7,
            height: 11,
            background: p.color,
            borderRadius: 2,
            animationDuration: `${p.duration}s`,
            animationDelay: `${p.delay}s`,
          }}
        />
      ))}
    </>
  );
}

function EasterFall() {
  return (
    <>
      {EASTER_PIECES.map((p, i) => (
        <span
          key={i}
          className="theme-decor-piece"
          style={{
            left: p.left,
            fontSize: p.size,
            lineHeight: 1,
            animationDuration: `${p.duration}s`,
            animationDelay: `${p.delay}s`,
          }}
        >
          {p.emoji}
        </span>
      ))}
    </>
  );
}

export function ThemeDecorations({ decoration }: { decoration: string }) {
  if (decoration === "natal") return <Snowfall />;
  if (decoration === "ano_novo") return <ConfettiRain pieces={GOLD_CONFETTI} />;
  if (decoration === "carnaval") return <ConfettiRain pieces={COLOR_CONFETTI} />;
  if (decoration === "pascoa") return <EasterFall />;
  return null;
}
