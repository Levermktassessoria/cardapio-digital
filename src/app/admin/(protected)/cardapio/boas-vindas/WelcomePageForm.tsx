"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Restaurant } from "@prisma/client";
import { updateWelcomePage, setWelcomeLogo, setWelcomeBackgroundImage } from "@/lib/actions/welcome-page";
import { WelcomeView } from "@/components/WelcomeView";

export function WelcomePageForm({ restaurant }: { restaurant: Restaurant }) {
  const router = useRouter();
  const [enabled, setEnabled] = useState(restaurant.welcomePageEnabled);
  const [title, setTitle] = useState(restaurant.welcomeTitle ?? "");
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
  const [instagramUrl, setInstagramUrl] = useState(restaurant.welcomeInstagramUrl ?? "");
  const [instagramButtonText, setInstagramButtonText] = useState(restaurant.welcomeInstagramButtonText);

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
      welcomeBackgroundType: backgroundType,
      welcomeBackgroundColor: backgroundColor,
      welcomeMenuButtonText: menuButtonText,
      welcomeReviewButtonText: reviewButtonText,
      welcomeInstagramUrl: instagramUrl,
      welcomeInstagramButtonText: instagramButtonText,
    });
    setPending(false);
    setSaved(true);
    router.refresh();
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <div className="space-y-4 rounded-xl border bg-white p-4">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
          <span className="text-sm font-medium text-neutral-900">
            Ativar página de boas-vindas (o QR code da mesa cai aqui primeiro, antes do cardápio)
          </span>
        </label>

        <div>
          <label className="mb-1 block text-sm text-neutral-600">Logo</label>
          <div className="flex items-center gap-3">
            {logoUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logoUrl} alt="Logo" className="h-14 w-14 rounded-full border object-cover" />
            )}
            <button
              type="button"
              onClick={() => logoInputRef.current?.click()}
              disabled={logoUploading}
              className="rounded-lg border px-3 py-1.5 text-sm font-medium text-neutral-700 disabled:opacity-60"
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
        </div>

        <div>
          <label className="mb-1 block text-sm text-neutral-600">Frase de título</label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={restaurant.name}
            className="w-full rounded-lg border px-3 py-2 text-sm"
          />
        </div>

        <div>
          <p className="mb-1.5 text-sm text-neutral-600">Fundo da página</p>
          <div className="mb-2 flex gap-4 text-sm">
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
            <input
              type="color"
              value={backgroundColor}
              onChange={(e) => setBackgroundColor(e.target.value)}
              className="h-10 w-20 rounded-lg border"
            />
          ) : (
            <div className="flex items-center gap-3">
              {backgroundImageUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={backgroundImageUrl} alt="Fundo" className="h-14 w-20 rounded-lg border object-cover" />
              )}
              <button
                type="button"
                onClick={() => bgInputRef.current?.click()}
                disabled={bgUploading}
                className="rounded-lg border px-3 py-1.5 text-sm font-medium text-neutral-700 disabled:opacity-60"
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

        {uploadError && <p className="text-sm text-red-600">{uploadError}</p>}

        <div>
          <label className="mb-1 block text-sm text-neutral-600">Texto do botão do cardápio</label>
          <input
            value={menuButtonText}
            onChange={(e) => setMenuButtonText(e.target.value)}
            className="w-full rounded-lg border px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm text-neutral-600">Texto do botão de avaliação</label>
          <input
            value={reviewButtonText}
            onChange={(e) => setReviewButtonText(e.target.value)}
            className="w-full rounded-lg border px-3 py-2 text-sm"
          />
        </div>

        <div className="rounded-lg border p-3">
          <p className="mb-2 text-sm font-medium text-neutral-700">Redes sociais (opcional)</p>
          <label className="mb-1 block text-sm text-neutral-600">Link do Instagram</label>
          <input
            value={instagramUrl}
            onChange={(e) => setInstagramUrl(e.target.value)}
            placeholder="https://instagram.com/seurestaurante"
            className="mb-2 w-full rounded-lg border px-3 py-2 text-sm"
          />
          <label className="mb-1 block text-sm text-neutral-600">Texto do botão</label>
          <input
            value={instagramButtonText}
            onChange={(e) => setInstagramButtonText(e.target.value)}
            className="w-full rounded-lg border px-3 py-2 text-sm"
          />
          <p className="mt-1 text-xs text-neutral-400">
            Só aparece pro cliente se tiver um link preenchido aqui.
          </p>
        </div>

        <div>
          <button
            onClick={save}
            disabled={pending}
            className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
          >
            {pending ? "Guardando..." : "Guardar"}
          </button>
          {saved && <span className="ml-2 text-sm text-green-700">Guardado!</span>}
        </div>

        <p className="text-xs text-neutral-400">
          {enabled
            ? "O QR code das mesas já está apontando pra esta página — gerencie em Mesas / QR codes."
            : "Desativada: o QR code das mesas continua indo direto pro cardápio."}
        </p>
      </div>

      <div className="lg:sticky lg:top-4 lg:self-start">
        <p className="mb-2 text-center text-xs font-medium uppercase text-neutral-400">
          Pré-visualização ao vivo
        </p>
        <div className="mx-auto w-[260px] rounded-[2.5rem] border-[10px] border-neutral-900 bg-neutral-900 shadow-xl">
          <div className="relative h-[520px] w-full overflow-hidden rounded-[1.75rem] bg-white">
            <div className="absolute left-1/2 top-0 z-10 h-5 w-24 -translate-x-1/2 rounded-b-xl bg-neutral-900" />
            <WelcomeView
              restaurantName={restaurant.name}
              brandColor={restaurant.brandColor}
              logoUrl={logoUrl}
              title={title}
              backgroundType={backgroundType}
              backgroundColor={backgroundColor}
              backgroundImageUrl={backgroundImageUrl}
              menuButtonText={menuButtonText}
              reviewButtonText={reviewButtonText}
              instagramUrl={instagramUrl || null}
              instagramButtonText={instagramButtonText}
              interactive={false}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
