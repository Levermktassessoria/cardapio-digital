"use client";

import { useEffect, useState } from "react";
import { WelcomeView } from "@/components/WelcomeView";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import type { Lang } from "@/lib/i18n";

export function BoasVindasClient({
  restaurantSlug,
  restaurantId,
  restaurantName,
  brandColor,
  logoUrl,
  logoSize,
  title,
  textColor,
  backgroundType,
  backgroundColor,
  backgroundImageUrl,
  menuButtonText,
  reviewButtonText,
  instagramUrl,
  instagramButtonText,
  wifiEnabled,
  wifiButtonText,
  wifiPassword,
  menuHref,
  orderHref,
  orderButtonText,
  reviewHref,
  reviewOpensNewTab,
  decoration,
  enabledLanguages,
  translations,
}: {
  restaurantSlug: string;
  restaurantId: string;
  restaurantName: string;
  brandColor: string;
  logoUrl: string | null;
  logoSize: number;
  title: string | null;
  textColor: string;
  backgroundType: "COLOR" | "IMAGE";
  backgroundColor: string | null;
  backgroundImageUrl: string | null;
  menuButtonText?: string;
  reviewButtonText: string;
  instagramUrl: string | null;
  instagramButtonText: string;
  wifiEnabled: boolean;
  wifiButtonText: string;
  wifiPassword: string | null;
  menuHref?: string;
  orderHref?: string;
  orderButtonText?: string;
  reviewHref: string;
  reviewOpensNewTab: boolean;
  decoration: string;
  enabledLanguages: string[];
  translations: Record<string, Record<string, string>>;
}) {
  const availableLanguages = ["pt", ...enabledLanguages.filter((l) => l !== "pt")] as Lang[];
  const [lang, setLang] = useState<Lang>("pt");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(`cardapio-lang-${restaurantSlug}`) as Lang | null;
      if (saved && availableLanguages.includes(saved)) setLang(saved);
    } catch {
      /* localStorage indisponível — fica em português */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function changeLang(next: Lang) {
    setLang(next);
    try {
      localStorage.setItem(`cardapio-lang-${restaurantSlug}`, next);
    } catch {
      /* ignora falha ao persistir preferência de idioma */
    }
  }

  function tr(field: string, fallback: string) {
    if (lang === "pt") return fallback;
    return translations[lang]?.[`Restaurant:${restaurantId}:${field}`] ?? fallback;
  }

  return (
    <div className="relative min-h-screen w-full">
      <LanguageSwitcher lang={lang} available={availableLanguages} onChange={changeLang} />
      <WelcomeView
        restaurantName={restaurantName}
        brandColor={brandColor}
        logoUrl={logoUrl}
        logoSize={logoSize}
        title={title ? tr("welcomeTitle", title) : title}
        textColor={textColor}
        backgroundType={backgroundType}
        backgroundColor={backgroundColor}
        backgroundImageUrl={backgroundImageUrl}
        menuButtonText={menuButtonText ? tr("welcomeMenuButtonText", menuButtonText) : undefined}
        reviewButtonText={tr("welcomeReviewButtonText", reviewButtonText)}
        instagramUrl={instagramUrl}
        instagramButtonText={tr("welcomeInstagramButtonText", instagramButtonText)}
        wifiEnabled={wifiEnabled}
        wifiButtonText={tr("welcomeWifiButtonText", wifiButtonText)}
        wifiPassword={wifiPassword}
        menuHref={menuHref}
        orderHref={orderHref}
        orderButtonText={orderButtonText ? tr("welcomeOrderButtonText", orderButtonText) : undefined}
        reviewHref={reviewHref}
        reviewOpensNewTab={reviewOpensNewTab}
        decoration={decoration}
        interactive
      />
    </div>
  );
}
