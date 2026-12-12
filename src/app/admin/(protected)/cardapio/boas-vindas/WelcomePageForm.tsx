"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Restaurant } from "@prisma/client";
import { updateWelcomePage, setWelcomeLogo, setWelcomeBackgroundImage } from "@/lib/actions/welcome-page";
import { WelcomeView } from "@/components/WelcomeView";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (hex: string) => void;
}) {
  const [hexInput, setHexInput] = useState(value);

  function commitHex(raw: string) {
    setHexInput(raw);
    const withHash = raw.startsWith("#") ? raw : `#${raw}`;
    if (HEX_RE.test(withHash)) onChange(withHash);
  }

  return (
    <div>
      <label className="mb-1 block text-sm text-text-muted">{label}</label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={HEX_RE.test(value) ? value : "#000000"}
          onChange={(e) => {
            onChange(e.target.value);
            setHexInput(e.target.value);
          }}
          className="h-10 w-14 shrink-0 rounded-lg border border-border-input bg-surface"
        />
        <input
          value={hexInput}
          onChange={(e) => commitHex(e.target.value)}
          placeholder="#RRGGBB"
          maxLength={7}
          className="w-28 rounded-lg border border-border-input bg-surface px-3 py-2 text-sm uppercase text-text"
        />
      </div>
    </div>
  );
}

export function WelcomePageForm({
  restaurant,
  activeThemeDecoration,
  activeThemeName,
}: {
  restaurant: Restaurant;
  activeThemeDecoration: string;
  activeThemeName: string | null;
}) {
  const router = useRouter();
  const [enabled, setEnabled] = useState(restaurant.welcomePageEnabled);
  const [title, setTitle] = useState(restaurant.welcomeTitle ?? "");
  const [textColor, setTextColor] = useState(restaurant.welcomeTextColor);
  const [logoSize, setLogoSize] = useState(restaurant.welcomeLogoSize);
  const [backgroundType, setBackgroundType] = useState<"COLOR" | "IMAGE">(
    (restaurant.welcomeBackgroundType as "COLOR" | "IMAGE") ?? "COLOR"
  );
  const [backgroundColor, setBackgroundColor] = useState(
    restaurant.welcomeBackgroundColor ?? restaurant.brandColor
  );
  const [backgroundImageUrl, setBackgroundImageUrl] = useState(restaurant.welcomeBackgroundImageUrl);
  const [logoUrl, setLogoUrl] = useState(restaurant.logoUrl);
  const [menuButtonText, setMenuButtonText] = useState(restaurant.welcomeMenuButtonText);
  const [reviewButtonText, setReviewButtonText] = useState(restaurant.welcomeReviewButtonText);
  const [googleReviewUrl, setGoogleReviewUrl] = useState(restaurant.googleReviewUrl ?? "");
  const [instagramUrl, setInstagramUrl] = useState(restaurant.welcomeInstagramUrl ?? "");
  const [instagramButtonText, setInstagramButtonText] = useState(restaurant.welcomeInstagramButtonText);
  const [wifiEnabled, setWifiEnabled] = useState(restaurant.welcomeWifiEnabled);
  const [wifiButtonText, setWifiButtonText] = useState(restaurant.welcomeWifiButtonText);
  const [wifiPassword, setWifiPassword] = useState(restaurant.welcomeWifiPassword ?? "");
  const [orderEnabled, setOrderEnabled] = useState(restaurant.welcomeOrderEnabled);
  const [orderButtonText, setOrderButtonText] = useState(restaurant.welcomeOrderButtonText);
  const [waitingBackgroundColor, setWaitingBackgroundColor] = useState(
    restaurant.waitingBackgroundColor ?? restaurant.brandColor
  );
  const [waitingButtonColor, setWaitingButtonColor] = useState(restaurant.waitingButtonColor);

  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);
  const [logoUploading, setLogoUploading] = useState(false);
  const [bgUploading, setBgUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const bgInputRef = useRef<HTMLInputElement>(null);

  async function uploadFile(file: File) {
    const formData = new FormData();
    formData.append("file", file);
    const res = await fetch("/api/upload", { method: "POST", body: formData });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error ?? "Falha no upload");
    return data.url as string;
  }

  async function onLogoSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setLogoUploading(true);
    try {
      const url = await uploadFile(file);
      setLogoUrl(url);
      await setWelcomeLogo(url);
      router.refresh();
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Falha no upload");
    } finally {
      setLogoUploading(false);
      if (logoInputRef.current) logoInputRef.current.value = "";
    }
  }

  async function onBackgroundImageSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setBgUploading(true);
    try {
      const url = await uploadFile(file);
      setBackgroundImageUrl(url);
      await setWelcomeBackgroundImage(url);
      router.refresh();
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Falha no upload");
    } finally {
      setBgUploading(false);
      if (bgInputRef.current) bgInputRef.current.value = "";
    }
  }

  async function save() {
    setPending(true);
    setSaved(false);
    await updateWelcomePage({
      welcomePageEnabled: enabled,
      welcomeTitle: title,
      welcomeTextColor: textColor,
      welcomeLogoSize: logoSize,
      welcomeBackgroundType: backgroundType,
      welcomeBackgroundColor: backgroundColor,
      welcomeMenuButtonText: menuButtonText,
      welcomeReviewButtonText: reviewButtonText,
      welcomeInstagramUrl: instagramUrl,
      welcomeInstagramButtonText: instagramButtonText,
      googleReviewUrl,
      welcomeWifiEnabled: wifiEnabled,
      welcomeWifiButtonText: wifiButtonText,
      welcomeWifiPassword: wifiPassword,
      welcomeOrderEnabled: orderEnabled,
      welcomeOrderButtonText: orderButtonText,
      waitingBackgroundColor,
      waitingButtonColor,
    });
    setPending(false);
    setSaved(true);
    router.refresh();
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <div className="space-y-4 rounded-xl border border-border bg-surface p-4">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
          <span className="text-sm font-medium text-text">
            Ativar página de boas-vindas (o QR code da mesa cai aqui primeiro, antes do cardápio)
          </span>
        </label>

        <div>
          <label className="mb-1 block text-sm text-text-muted">Logo</label>
          <div className="flex items-center gap-3">
            {logoUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logoUrl} alt="Logo" className="h-14 w-14 rounded-full object-cover" />
            )}
            <button
              type="button"
              onClick={() => logoInputRef.current?.click()}
              disabled={logoUploading}
              className="rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-text disabled:opacity-60"
            >
              {logoUploading ? "Enviando..." : logoUrl ? "Trocar logo" : "Carregar logo"}
            </button>
            <input
              ref={logoInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={onLogoSelected}
            />
          </div>
          {logoUrl && (
            <div className="mt-2 flex items-center gap-3">
              <label className="shrink-0 text-xs text-text-muted">Tamanho</label>
              <input
                type="range"
                min={40}
                max={200}
                step={8}
                value={logoSize}
                onChange={(e) => setLogoSize(Number(e.target.value))}
                className="w-full"
              />
              <span className="w-12 shrink-0 text-right text-xs text-text-muted">{logoSize}px</span>
            </div>
          )}
        </div>

        <Input
          label="Frase de título"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={restaurant.name}
        />

        <ColorField label="Cor do texto (título, botão de avaliar, Instagram)" value={textColor} onChange={setTextColor} />

        <div>
          <p className="mb-1.5 text-sm text-text-muted">Fundo da página</p>
          <div className="mb-2 flex gap-4 text-sm text-text">
            <label className="flex items-center gap-1.5">
              <input
                type="radio"
                checked={backgroundType === "COLOR"}
                onChange={() => setBackgroundType("COLOR")}
              />
              Cor
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="radio"
                checked={backgroundType === "IMAGE"}
                onChange={() => setBackgroundType("IMAGE")}
              />
              Imagem
            </label>
          </div>
          {backgroundType === "COLOR" ? (
            <ColorField label="Cor de fundo" value={backgroundColor} onChange={setBackgroundColor} />
          ) : (
            <div className="flex items-center gap-3">
              {backgroundImageUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={backgroundImageUrl} alt="Fundo" className="h-14 w-20 rounded-lg border border-border object-cover" />
              )}
              <button
                type="button"
                onClick={() => bgInputRef.current?.click()}
                disabled={bgUploading}
                className="rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-text disabled:opacity-60"
              >
                {bgUploading ? "Enviando..." : backgroundImageUrl ? "Trocar imagem" : "Carregar imagem"}
              </button>
              <input
                ref={bgInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={onBackgroundImageSelected}
              />
            </div>
          )}
        </div>

        {uploadError && <p className="text-sm text-danger">{uploadError}</p>}

        <Input
          label="Texto do botão do cardápio"
          value={menuButtonText}
          onChange={(e) => setMenuButtonText(e.target.value)}
        />

        <div className="space-y-2 rounded-lg border border-border p-3">
          <p className="text-sm font-medium text-text">Avaliação no Google</p>
          <Input
            label="Link de avaliação do Google"
            value={googleReviewUrl}
            onChange={(e) => setGoogleReviewUrl(e.target.value)}
            placeholder="https://g.page/r/.../review"
          />
          <Input
            label="Texto do botão"
            value={reviewButtonText}
            onChange={(e) => setReviewButtonText(e.target.value)}
          />
          <p className="text-xs text-text-muted">
            Com o link preenchido, o botão leva direto pra avaliação no Google. Sem link, cai na página de
            avaliação do próprio sistema.
          </p>
        </div>

        <div className="space-y-2 rounded-lg border border-border p-3">
          <p className="text-sm font-medium text-text">Redes sociais (opcional)</p>
          <Input
            label="Link do Instagram"
            value={instagramUrl}
            onChange={(e) => setInstagramUrl(e.target.value)}
            placeholder="https://instagram.com/seurestaurante"
          />
          <Input
            label="Texto do botão"
            value={instagramButtonText}
            onChange={(e) => setInstagramButtonText(e.target.value)}
          />
          <p className="text-xs text-text-muted">
            Só aparece pro cliente se tiver um link preenchido aqui.
          </p>
        </div>

        <div className="space-y-2 rounded-lg border border-border p-3">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={wifiEnabled} onChange={(e) => setWifiEnabled(e.target.checked)} />
            <span className="text-sm font-medium text-text">Wi-Fi</span>
          </label>
          <Input
            label="Texto do botão"
            value={wifiButtonText}
            onChange={(e) => setWifiButtonText(e.target.value)}
          />
          <Input
            label="Senha do Wi-Fi"
            value={wifiPassword}
            onChange={(e) => setWifiPassword(e.target.value)}
            placeholder="Ex: casa12345"
          />
          <p className="text-xs text-text-muted">
            Só aparece pro cliente se estiver ativado e tiver uma senha preenchida aqui. O cliente clica no
            botão, a senha aparece numa barra com um botão de copiar.
          </p>
        </div>

        <div className="space-y-2 rounded-lg border border-border p-3">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={orderEnabled} onChange={(e) => setOrderEnabled(e.target.checked)} />
            <span className="text-sm font-medium text-text">Pedir takeaway</span>
          </label>
          <Input
            label="Texto do botão"
            value={orderButtonText}
            onChange={(e) => setOrderButtonText(e.target.value)}
          />
          <p className="text-xs text-text-muted">
            Só aparece na boas-vindas sem mesa (link pra divulgar no Instagram/QR code do takeaway, em{" "}
            <code className="rounded bg-bg px-1">/boas-vindas</code>) — a boas-vindas da mesa nunca
            mostra esse botão.
          </p>
        </div>

        <div className="rounded-lg border border-border p-3">
          <p className="mb-2 text-sm font-medium text-text">Telas de espera (aguardando liberação)</p>
          <p className="mb-3 text-xs text-text-muted">
            Aparecem quando o cliente pede acesso à mesa, ou envia um pedido de takeaway e espera o
            restaurante aceitar. Vale pra mesa e pra takeaway juntos.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <ColorField label="Cor de fundo" value={waitingBackgroundColor} onChange={setWaitingBackgroundColor} />
            <ColorField label="Cor do botão" value={waitingButtonColor} onChange={setWaitingButtonColor} />
          </div>
        </div>

        <div>
          <Button onClick={save} loading={pending}>
            {pending ? "Guardando..." : "Guardar"}
          </Button>
          {saved && <span className="ml-2 text-sm text-success">Guardado!</span>}
        </div>

        <p className="text-xs text-text-muted">
          {enabled
            ? "O QR code das mesas já está apontando pra esta página — gerencie em Mesas / QR codes."
            : "Desativada: o QR code das mesas continua indo direto pro cardápio."}
        </p>
      </div>

      <div className="lg:sticky lg:top-4 lg:self-start">
        <p className="mb-2 text-center text-xs font-medium uppercase text-text-muted">
          Pré-visualização ao vivo
        </p>
        <div className="mx-auto w-[260px] rounded-[2.5rem] border-[10px] border-neutral-900 bg-neutral-900 shadow-xl">
          <div className="relative h-[520px] w-full overflow-hidden rounded-[1.75rem] bg-white">
            <div className="absolute left-1/2 top-0 z-10 h-5 w-24 -translate-x-1/2 rounded-b-xl bg-neutral-900" />
            <WelcomeView
              restaurantName={restaurant.name}
              brandColor={restaurant.brandColor}
              logoUrl={logoUrl}
              logoSize={logoSize}
              title={title}
              textColor={textColor}
              backgroundType={backgroundType}
              backgroundColor={backgroundColor}
              backgroundImageUrl={backgroundImageUrl}
              menuButtonText={menuButtonText}
              reviewButtonText={reviewButtonText}
              instagramUrl={instagramUrl || null}
              instagramButtonText={instagramButtonText}
              wifiEnabled={wifiEnabled}
              wifiButtonText={wifiButtonText}
              wifiPassword={wifiPassword || null}
              orderHref={orderEnabled ? "#" : undefined}
              orderButtonText={orderButtonText}
              decoration={activeThemeDecoration}
              interactive={false}
            />
          </div>
        </div>
        <p className="mt-2 text-center text-xs text-text-muted">
          {activeThemeName
            ? `Efeito de tela seguindo o modelo "${activeThemeName}" do cardápio.`
            : "Sem efeito de tela — ative um modelo em Cardápio > Central de modelos."}
        </p>
        {orderEnabled && (
          <p className="mt-1 text-center text-xs text-text-muted">
            O botão &quot;{orderButtonText}&quot; só aparece na boas-vindas sem mesa (não nesta pré-visualização
            da mesa) — mesmo assim, mostrado aqui pra conferir o texto/cor.
          </p>
        )}
      </div>
    </div>
  );
}
