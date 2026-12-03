"use client";

import { useEffect, useState } from "react";

export type ThemeBannerView = {
  bannerType: "logo" | "text" | "carousel";
  bannerText: string | null;
  bannerImageUrls: string[];
  primaryColor: string;
  logoUrl: string | null;
  headingFontClassName: string;
};

export function ThemeBanner({
  banner,
  restaurantName,
}: {
  banner: ThemeBannerView;
  restaurantName: string;
}) {
  const [slide, setSlide] = useState(0);
  const images = banner.bannerImageUrls;

  useEffect(() => {
    if (banner.bannerType !== "carousel" || images.length < 2) return;
    const interval = setInterval(() => setSlide((s) => (s + 1) % images.length), 4000);
    return () => clearInterval(interval);
  }, [banner.bannerType, images.length]);

  if (banner.bannerType === "carousel" && images.length > 0) {
    return (
      <div className="relative h-48 w-full overflow-hidden text-white">
        {images.map((url, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={url}
            src={url}
            alt={restaurantName}
            className="absolute inset-0 h-full w-full object-cover transition-opacity duration-700"
            style={{ opacity: i === slide ? 1 : 0 }}
          />
        ))}
        <div className="absolute inset-0 bg-black/35" />
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 p-4 text-center">
          <p className={`text-2xl font-bold drop-shadow ${banner.headingFontClassName}`}>{restaurantName}</p>
        </div>
        {images.length > 1 && (
          <div className="absolute bottom-2 left-1/2 flex -translate-x-1/2 gap-1.5">
            {images.map((_, i) => (
              <span
                key={i}
                className="h-1.5 w-1.5 rounded-full"
                style={{ background: i === slide ? "white" : "rgba(255,255,255,0.4)" }}
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  if (banner.bannerType === "logo") {
    return (
      <div
        className="flex h-48 w-full flex-col items-center justify-center gap-2 p-4 text-center text-white"
        style={{ backgroundColor: banner.primaryColor }}
      >
        {banner.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={banner.logoUrl} alt={restaurantName} className="h-20 w-20 rounded-full object-cover shadow-lg" />
        ) : (
          <span className="text-4xl">🍽️</span>
        )}
        <p className={`text-xl font-bold ${banner.headingFontClassName}`}>{restaurantName}</p>
      </div>
    );
  }

  return (
    <div
      className="flex h-40 w-full flex-col items-center justify-center gap-1 p-4 text-center text-white"
      style={{ backgroundColor: banner.primaryColor }}
    >
      <p className={`text-2xl font-bold drop-shadow ${banner.headingFontClassName}`}>
        {banner.bannerText || restaurantName}
      </p>
      <p className="text-sm opacity-80">{restaurantName}</p>
    </div>
  );
}
