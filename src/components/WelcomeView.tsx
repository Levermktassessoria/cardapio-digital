function WelcomeButton({
  href,
  interactive,
  target,
  rel,
  className,
  children,
}: {
  href: string;
  interactive: boolean;
  target?: string;
  rel?: string;
  className: string;
  children: React.ReactNode;
}) {
  if (interactive) {
    return (
      <a href={href} target={target} rel={rel} className={className}>
        {children}
      </a>
    );
  }
  return <div className={className}>{children}</div>;
}

export function WelcomeView({
  restaurantName,
  brandColor,
  logoUrl,
  title,
  backgroundType,
  backgroundColor,
  backgroundImageUrl,
  menuButtonText,
  reviewButtonText,
  instagramUrl,
  instagramButtonText,
  menuHref = "#",
  reviewHref = "#",
  interactive = true,
}: {
  restaurantName: string;
  brandColor: string;
  logoUrl: string | null;
  title: string | null;
  backgroundType: "COLOR" | "IMAGE";
  backgroundColor: string | null;
  backgroundImageUrl: string | null;
  menuButtonText: string;
  reviewButtonText: string;
  instagramUrl: string | null;
  instagramButtonText: string;
  menuHref?: string;
  reviewHref?: string;
  interactive?: boolean;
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
      <div className="relative flex w-full flex-col items-center gap-6">
        {logoUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={logoUrl}
            alt={restaurantName}
            className="h-20 w-20 rounded-full border-2 border-white/80 object-cover shadow-lg"
          />
        )}
        <h1 className="text-2xl font-bold text-white drop-shadow-md">{title || restaurantName}</h1>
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
            className="block w-full rounded-full border-2 border-white px-6 py-3 text-sm font-semibold text-white"
          >
            {reviewButtonText}
          </WelcomeButton>
          {instagramUrl && (
            <WelcomeButton
              href={instagramUrl}
              interactive={interactive}
              target="_blank"
              rel="noreferrer"
              className="block w-full px-6 py-2 text-sm font-medium text-white underline underline-offset-4 opacity-90"
            >
              {instagramButtonText}
            </WelcomeButton>
          )}
        </div>
      </div>
    </div>
  );
}
