"use client";

import { useEffect, useState } from "react";

// Pra texto sempre legível em cima de uma cor que o dono escolhe livremente
// (ex.: faixa do Estiloso) — preto em cores claras, branco em cores escuras.
function readableTextColor(hex: string): string {
  const r = parseInt(hex.slice(1, 3), 16) || 0;
  const g = parseInt(hex.slice(3, 5), 16) || 0;
  const b = parseInt(hex.slice(5, 7), 16) || 0;
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.6 ? "#1a1a1a" : "#ffffff";
}

// Carrossel de fotos com crossfade + leve zoom (Ken Burns) na foto visível —
// usado nos 3 heróis de layout. Sem fotos (bannerImageUrls vazio), não
// desenha nada — quem chama decide o fundo substituto (cor/degradê do tema).
function HeroCarousel({ images, alt }: { images: string[]; alt: string }) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (images.length < 2) return;
    const id = setInterval(() => setIndex((i) => (i + 1) % images.length), 5200);
    return () => clearInterval(id);
  }, [images.length]);
  if (images.length === 0) return null;
  return (
    <div className="absolute inset-0 overflow-hidden">
      {images.map((url, i) => (
        <div
          key={url + i}
          className="absolute inset-0 transition-opacity duration-[1400ms] ease-in-out"
          style={{ opacity: i === index ? 1 : 0 }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt={alt} className={`h-full w-full object-cover ${i === index ? "hero-kenburns" : ""}`} />
        </div>
      ))}
    </div>
  );
}

export type HeroProps = {
  restaurantName: string;
  logoUrl: string | null;
  accentColor: string;
  secondaryColor: string;
  titleFont: string;
  bannerText: string | null;
  bannerRibbonText: string | null;
  bannerImageUrls: string[];
  seeMenuLabel: string;
  onSeeMenu: () => void;
  categoryNames?: string[];
  marqueeText?: string | null;
  address?: string | null;
  openingHoursText?: string | null;
};

function Ribbon({ text }: { text: string | null }) {
  if (!text) return null;
  return (
    <p className="hero-fade-up font-['Great_Vibes',cursive] text-3xl leading-none text-white/90" style={{ fontFamily: "var(--font-great-vibes), cursive" }}>
      {text}
    </p>
  );
}

function Logo({ name, logoUrl, color }: { name: string; logoUrl: string | null; color: string }) {
  const initials = name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <span
      className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border-[1.5px] text-base font-bold"
      style={{ borderColor: color, color }}
    >
      {logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logoUrl} alt={name} className="h-full w-full object-cover" />
      ) : (
        initials
      )}
    </span>
  );
}

// ESTILOSO — tela cheia, título gigante em caixa alta, faixa de categorias
// rolando (marquee) no rodapé do hero.
export function HeroEstiloso(props: HeroProps) {
  const {
    restaurantName,
    logoUrl,
    accentColor,
    secondaryColor,
    bannerText,
    bannerRibbonText,
    bannerImageUrls,
    seeMenuLabel,
    onSeeMenu,
    categoryNames = [],
    marqueeText,
  } = props;
  // Texto customizado (separado por vírgula) tem prioridade; sem isso, usa
  // os nomes das categorias do cardápio automaticamente.
  const marqueeWords = marqueeText
    ? marqueeText.split(",").map((w) => w.trim()).filter(Boolean)
    : categoryNames;
  const marquee = marqueeWords.length > 0 ? [...marqueeWords, ...marqueeWords] : [];

  return (
    <div className="relative isolate flex min-h-[560px] flex-col overflow-hidden text-white">
      <HeroCarousel images={bannerImageUrls} alt={restaurantName} />
      {bannerImageUrls.length === 0 && <div className="absolute inset-0" style={{ backgroundColor: "#141414" }} />}
      <div
        className="absolute inset-0"
        style={{ background: "linear-gradient(180deg, rgba(0,0,0,.45), rgba(0,0,0,.2) 38%, rgba(0,0,0,.55) 78%, #141414)" }}
      />
      <div className="relative z-[1] mx-auto flex w-full max-w-xl flex-1 flex-col justify-end gap-4 px-4 pb-10 pt-24">
        <div className="hero-fade-up flex items-center gap-3 text-sm font-bold">
          <Logo name={restaurantName} logoUrl={logoUrl} color={accentColor} />
          <span>{restaurantName}</span>
        </div>
        <Ribbon text={bannerRibbonText} />
        <h1
          className="hero-fade-up max-w-[13ch] text-[2.6rem] font-extrabold uppercase leading-[0.92] tracking-tight"
          style={{ fontFamily: "var(--font-syne), sans-serif", animationDelay: "0.12s" }}
        >
          {bannerText || restaurantName}
        </h1>
        <button
          onClick={onSeeMenu}
          className="hero-fade-up self-start rounded-full px-6 py-3 text-sm font-semibold"
          style={{ backgroundColor: accentColor, color: "#fff", animationDelay: "0.24s" }}
        >
          {seeMenuLabel}
        </button>
      </div>
      {marquee.length > 0 && (
        <div
          className="relative z-[1] overflow-hidden whitespace-nowrap py-3 text-lg font-extrabold uppercase"
          style={{ backgroundColor: secondaryColor, color: readableTextColor(secondaryColor) }}
        >
          <div className="hero-marquee-track inline-flex w-max gap-8" style={{ fontFamily: "var(--font-syne), sans-serif" }}>
            {marquee.map((name, i) => (
              <span key={i}>★ {name}</span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// LUXO — centrado, moldura dourada fina, monograma, tudo em itálico.
export function HeroLuxo(props: HeroProps) {
  const { restaurantName, logoUrl, accentColor, bannerText, bannerRibbonText, bannerImageUrls, seeMenuLabel, onSeeMenu } = props;

  return (
    <div className="relative isolate flex min-h-[600px] items-center justify-center overflow-hidden text-center" style={{ color: "#f3ead8" }}>
      <HeroCarousel images={bannerImageUrls} alt={restaurantName} />
      {bannerImageUrls.length === 0 && <div className="absolute inset-0" style={{ backgroundColor: "#100e0b" }} />}
      <div
        className="absolute inset-0"
        style={{ background: "radial-gradient(ellipse at center, rgba(10,8,6,.5), rgba(10,8,6,.86)), linear-gradient(180deg, transparent 70%, #100e0b)" }}
      />
      <div className="pointer-events-none absolute inset-[18px] border" style={{ borderColor: `${accentColor}8c` }}>
        <div className="absolute inset-[6px] border" style={{ borderColor: `${accentColor}38` }} />
      </div>
      <div className="relative z-[1] grid justify-items-center gap-4 px-7 py-24">
        <span
          className="flex h-[86px] w-[86px] items-center justify-center rounded-full border text-3xl italic"
          style={{ borderColor: accentColor, color: accentColor, fontFamily: "var(--font-cormorant), serif" }}
        >
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logoUrl} alt={restaurantName} className="h-full w-full rounded-full object-cover" />
          ) : (
            restaurantName.slice(0, 1).toUpperCase()
          )}
        </span>
        <Ribbon text={bannerRibbonText} />
        <h1
          className="hero-fade-up text-[3rem] italic leading-none"
          style={{ fontFamily: "var(--font-cormorant), serif", fontWeight: 500, animationDelay: "0.12s" }}
        >
          {restaurantName}
        </h1>
        <p
          className="hero-fade-up max-w-[32ch] text-[19px] font-light"
          style={{ color: "rgba(243,234,216,.8)", fontFamily: "var(--font-jost), sans-serif", animationDelay: "0.24s" }}
        >
          {bannerText}
        </p>
        <button
          onClick={onSeeMenu}
          className="hero-fade-up border px-7 py-3 text-xs font-medium uppercase tracking-[0.12em]"
          style={{ borderColor: accentColor, color: accentColor, animationDelay: "0.36s" }}
        >
          {seeMenuLabel}
        </button>
      </div>
    </div>
  );
}

// CLÁSSICO — texto à esquerda, foto em arco à direita, horário e morada.
export function HeroClassico(props: HeroProps) {
  const { restaurantName, logoUrl, accentColor, secondaryColor, bannerText, bannerRibbonText, bannerImageUrls, seeMenuLabel, onSeeMenu, address, openingHoursText } =
    props;

  return (
    <div className="px-4 pb-10 pt-10" style={{ color: "#2a211b" }}>
      <div className="mx-auto grid max-w-xl items-center gap-7 sm:grid-cols-[1.1fr_0.9fr]">
        <div className="grid justify-items-start gap-3">
          <div className="flex items-center gap-2 text-sm italic" style={{ color: secondaryColor }}>
            <Logo name={restaurantName} logoUrl={logoUrl} color={accentColor} />
            <span>Restaurante</span>
          </div>
          <Ribbon text={bannerRibbonText} />
          <h1
            className="hero-fade-up text-[2.4rem] leading-[1.02]"
            style={{ fontFamily: "var(--font-dm-serif), serif", color: accentColor, animationDelay: "0.12s" }}
          >
            {restaurantName}
          </h1>
          {bannerText && (
            <p
              className="hero-fade-up max-w-[34ch] text-lg italic"
              style={{ fontFamily: "var(--font-lora), serif", animationDelay: "0.24s" }}
            >
              {bannerText}
            </p>
          )}
          {(openingHoursText || address) && (
            <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm" style={{ color: "rgba(42,33,27,.68)" }}>
              {openingHoursText && (
                <li className="flex items-center gap-1.5">
                  🕒 <span>{openingHoursText}</span>
                </li>
              )}
              {address && (
                <li className="flex items-center gap-1.5">
                  📍 <span>{address}</span>
                </li>
              )}
            </ul>
          )}
          <button
            onClick={onSeeMenu}
            className="hero-fade-up mt-1 rounded-full px-6 py-3 text-sm font-medium"
            style={{ backgroundColor: accentColor, color: "#fff", animationDelay: "0.36s" }}
          >
            {seeMenuLabel}
          </button>
        </div>
        <div
          className="relative mx-3 aspect-[4/5] overflow-hidden rounded-t-full rounded-b-2xl shadow-xl"
          style={{ outline: `1px solid ${accentColor}`, outlineOffset: 10 }}
        >
          <HeroCarousel images={bannerImageUrls} alt={restaurantName} />
          {bannerImageUrls.length === 0 && (
            <div className="flex h-full w-full items-center justify-center text-5xl" style={{ backgroundColor: "#ece4d4" }}>
              🍽️
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
