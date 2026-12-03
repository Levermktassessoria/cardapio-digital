import { ThemeDecorations } from "@/components/ThemeDecorations";

function WelcomeButton({
  href,
  interactive,
  target,
  rel,
  className,
  style,
  children,
}: {
  href: string;
  interactive: boolean;
  target?: string;
  rel?: string;
  className: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}) {
  if (interactive) {
    return (
      <a href={href} target={target} rel={rel} className={className} style={style}>
        {children}
      </a>
    );
  }
  return (
    <div className={className} style={style}>
      {children}
    </div>
  );
}

export function WelcomeView({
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
  menuHref = "#",
  reviewHref = "#",
  reviewOpensNewTab = false,
  interactive = true,
  showBranding = true,
  decoration = "none",
}: {
  restaurantName: string;
  brandColor: string;
  logoUrl: string | null;
  logoSize: number;
  title: string | null;
  textColor: string;
  backgroundType: "COLOR" | "IMAGE";
  backgroundColor: string | null;
  backgroundImageUrl: string | null;
  menuButtonText: string;
  reviewButtonText: string;
  instagramUrl: string | null;
  instagramButtonText: string;
  menuHref?: string;
  reviewHref?: string;
  reviewOpensNewTab?: boolean;
  interactive?: boolean;
  showBranding?: boolean;
  // chave em src/components/ThemeDecorations.tsx — segue sozinha o mesmo
  // efeito do modelo ativo no cardápio, pra manter a mesma identidade
  decoration?: string;
}) {
  const useImage = backgroundType === "IMAGE" && !!backgroundImageUrl;
  const style: React.CSSProperties = useImage
    ? { backgroundImage: `url(${backgroundImageUrl})`, backgroundSize: "cover", backgroundPosition: "center" }
    : { backgroundColor: backgroundColor || brandColor };

  return (
    <div
      className="absolute inset-0 flex flex-col items-center justify-center gap-6 overflow-y-auto p-6 text-center"
      style={style}
    >
      {useImage && <div className="absolute inset-0 bg-black/30" />}
      <ThemeDecorations decoration={decoration} />
      <div className="relative flex w-full flex-col items-center gap-6">
        {logoUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={logoUrl}
            alt={restaurantName}
            style={{ width: logoSize, height: logoSize }}
            className="rounded-full object-cover shadow-lg"
          />
        )}
        <h1 className="text-2xl font-bold drop-shadow-md" style={{ color: textColor }}>
          {title || restaurantName}
        </h1>
        <div className="flex w-full max-w-xs flex-col gap-3">
          <WelcomeButton
            href={menuHref}
            interactive={interactive}
            className="block w-full rounded-full bg-white px-6 py-3 text-sm font-semibold text-neutral-900 shadow"
          >
            {menuButtonText}
          </WelcomeButton>
          <WelcomeButton
            href={reviewHref}
            interactive={interactive}
            target={reviewOpensNewTab ? "_blank" : undefined}
            rel={reviewOpensNewTab ? "noreferrer" : undefined}
            className="block w-full rounded-full border-2 px-6 py-3 text-sm font-semibold"
            style={{ borderColor: textColor, color: textColor }}
          >
            {reviewButtonText}
          </WelcomeButton>
          {instagramUrl && (
            <WelcomeButton
              href={instagramUrl}
              interactive={interactive}
              target="_blank"
              rel="noreferrer"
              className="block w-full px-6 py-2 text-sm font-medium underline underline-offset-4 opacity-90"
              style={{ color: textColor }}
            >
              {instagramButtonText}
            </WelcomeButton>
          )}
        </div>
      </div>
      {showBranding && (
        <a
          href="https://levermarketing.pt"
          target={interactive ? "_blank" : undefined}
          rel={interactive ? "noreferrer" : undefined}
          className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/40 px-3 py-1 text-[10px] font-medium text-white"
        >
          Desenvolvido por Lever Marketing
        </a>
      )}
    </div>
  );
}
