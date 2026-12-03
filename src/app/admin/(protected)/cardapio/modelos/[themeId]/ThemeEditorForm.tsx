"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { MenuTheme } from "@prisma/client";
import {
  updateTheme,
  setThemeBackgroundImage,
  addThemeBannerImage,
  removeThemeBannerImage,
} from "@/lib/actions/menu-themes";
import { HEADING_FONTS, headingFontClassName } from "@/lib/fonts";
import { ThemeDecorations } from "@/components/ThemeDecorations";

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
      <label className="mb-1 block text-sm text-neutral-600">{label}</label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={HEX_RE.test(value) ? value : "#000000"}
          onChange={(e) => {
            onChange(e.target.value);
            setHexInput(e.target.value);
          }}
          className="h-10 w-14 shrink-0 rounded-lg border"
        />
        <input
          value={hexInput}
          onChange={(e) => commitHex(e.target.value)}
          placeholder="#RRGGBB"
          maxLength={7}
          className="w-28 rounded-lg border px-3 py-2 text-sm uppercase"
        />
      </div>
    </div>
  );
}

function FontSelect({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (key: string) => void;
}) {
  return (
    <div>
      <label className="mb-1 block text-sm text-neutral-600">{label}</label>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm">
        {Object.entries(HEADING_FONTS).map(([key, font]) => (
          <option key={key} value={key}>
            {font.label}
          </option>
        ))}
      </select>
    </div>
  );
}

const DECORATIONS = [
  { value: "none", label: "Nenhuma" },
  { value: "natal", label: "Neve e enfeites de Natal" },
  { value: "ano_novo", label: "Confete dourado de Ano Novo" },
  { value: "pascoa", label: "Ovinhos e flores de Páscoa" },
  { value: "carnaval", label: "Confete colorido de Carnaval" },
];

const CARD_STYLES = [
  { value: "classic", label: "Clássico (foto em cima, texto embaixo)" },
  { value: "overlay", label: "Destaque (texto por cima da foto)" },
];

const BANNER_TYPES = [
  { value: "logo", label: "Logo + nome do restaurante" },
  { value: "text", label: "Frase grande" },
  { value: "carousel", label: "Carrossel de fotos (automático)" },
];

export function ThemeEditorForm({ theme }: { theme: MenuTheme }) {
  const router = useRouter();
  const [name, setName] = useState(theme.name);
  const [primaryColor, setPrimaryColor] = useState(theme.primaryColor);
  const [secondaryColor, setSecondaryColor] = useState(theme.secondaryColor);
  const [backgroundType, setBackgroundType] = useState<"COLOR" | "GRADIENT" | "IMAGE">(
    theme.backgroundType as "COLOR" | "GRADIENT" | "IMAGE"
  );
  const [backgroundColor, setBackgroundColor] = useState(theme.backgroundColor);
  const [backgroundColor2, setBackgroundColor2] = useState(theme.backgroundColor2 ?? theme.backgroundColor);
  const [backgroundImageUrl, setBackgroundImageUrl] = useState(theme.backgroundImageUrl);
  const [categoryTitleFont, setCategoryTitleFont] = useState(theme.categoryTitleFont);
  const [productTitleFont, setProductTitleFont] = useState(theme.productTitleFont);
  const [descriptionFont, setDescriptionFont] = useState(theme.descriptionFont);
  const [cardStyle, setCardStyle] = useState(theme.cardStyle);
  const [decoration, setDecoration] = useState(theme.decoration);
  const [bannerType, setBannerType] = useState(theme.bannerType);
  const [bannerText, setBannerText] = useState(theme.bannerText ?? "");
  const [bannerImageUrls, setBannerImageUrls] = useState<string[]>(theme.bannerImageUrls);

  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);
  const [bgUploading, setBgUploading] = useState(false);
  const [bannerUploading, setBannerUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const bgInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);

  async function uploadFile(file: File) {
    const formData = new FormData();
    formData.append("file", file);
    const res = await fetch("/api/upload", { method: "POST", body: formData });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error ?? "Falha no upload");
    return data.url as string;
  }

  async function onBackgroundImageSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setBgUploading(true);
    try {
      const url = await uploadFile(file);
      setBackgroundImageUrl(url);
      await setThemeBackgroundImage(theme.id, url);
      router.refresh();
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Falha no upload");
    } finally {
      setBgUploading(false);
      if (bgInputRef.current) bgInputRef.current.value = "";
    }
  }

  async function onBannerImageSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setBannerUploading(true);
    try {
      const url = await uploadFile(file);
      setBannerImageUrls((prev) => [...prev, url]);
      await addThemeBannerImage(theme.id, url);
      router.refresh();
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Falha no upload");
    } finally {
      setBannerUploading(false);
      if (bannerInputRef.current) bannerInputRef.current.value = "";
    }
  }

  async function removeBannerImage(url: string) {
    setBannerImageUrls((prev) => prev.filter((u) => u !== url));
    await removeThemeBannerImage(theme.id, url);
    router.refresh();
  }

  async function save() {
    setPending(true);
    setSaved(false);
    await updateTheme(theme.id, {
      name,
      primaryColor,
      secondaryColor,
      backgroundType,
      backgroundColor,
      backgroundColor2,
      categoryTitleFont,
      productTitleFont,
      descriptionFont,
      cardStyle,
      decoration,
      bannerType,
      bannerText,
    });
    setPending(false);
    setSaved(true);
    router.refresh();
  }

  const previewBg: React.CSSProperties =
    backgroundType === "IMAGE" && backgroundImageUrl
      ? { backgroundImage: `url(${backgroundImageUrl})`, backgroundSize: "cover", backgroundPosition: "center" }
      : backgroundType === "GRADIENT"
        ? { background: `linear-gradient(160deg, ${backgroundColor}, ${backgroundColor2})` }
        : { backgroundColor };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <button onClick={() => router.push("/admin/cardapio/modelos")} className="text-sm text-neutral-500">
          ← Voltar pra central de modelos
        </button>
        <Link
          href={`/admin/cardapio/modelos/${theme.id}/preview`}
          className="rounded-lg border px-3 py-1.5 text-sm font-medium text-neutral-700"
        >
          Pré-visualizar no cardápio real →
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="space-y-4 rounded-xl border bg-white p-4">
          <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">
            Este é o tema ativo do seu cardápio agora.
          </p>

          <div>
            <label className="mb-1 block text-sm text-neutral-600">Nome do modelo</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>

          <ColorField label="Cor principal (preços, botões, destaques)" value={primaryColor} onChange={setPrimaryColor} />
          <ColorField label="Cor secundária (detalhes, selos)" value={secondaryColor} onChange={setSecondaryColor} />

          <div className="rounded-lg border p-3">
            <p className="mb-2 text-sm font-medium text-neutral-700">Banner do topo</p>
            <select
              value={bannerType}
              onChange={(e) => setBannerType(e.target.value)}
              className="mb-2 w-full rounded-lg border px-3 py-2 text-sm"
            >
              {BANNER_TYPES.map((b) => (
                <option key={b.value} value={b.value}>
                  {b.label}
                </option>
              ))}
            </select>
            {bannerType === "text" && (
              <input
                value={bannerText}
                onChange={(e) => setBannerText(e.target.value)}
                placeholder="Ex: Feliz Natal 🎄"
                className="w-full rounded-lg border px-3 py-2 text-sm"
              />
            )}
            {bannerType === "logo" && (
              <p className="text-xs text-neutral-400">Usa a logo do restaurante (em Configurações ou Boas-vindas).</p>
            )}
            {bannerType === "carousel" && (
              <div className="space-y-2">
                <div className="flex flex-wrap gap-2">
                  {bannerImageUrls.map((url) => (
                    <div key={url} className="relative">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={url} alt="Banner" className="h-14 w-20 rounded-lg border object-cover" />
                      <button
                        onClick={() => removeBannerImage(url)}
                        className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-red-600 text-xs text-white"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => bannerInputRef.current?.click()}
                  disabled={bannerUploading}
                  className="rounded-lg border px-3 py-1.5 text-sm font-medium text-neutral-700 disabled:opacity-60"
                >
                  {bannerUploading ? "Enviando..." : "+ Adicionar foto ao carrossel"}
                </button>
                <input
                  ref={bannerInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={onBannerImageSelected}
                />
              </div>
            )}
          </div>

          <div>
            <p className="mb-1.5 text-sm text-neutral-600">Fundo da página</p>
            <div className="mb-2 flex gap-4 text-sm">
              <label className="flex items-center gap-1.5">
                <input type="radio" checked={backgroundType === "COLOR"} onChange={() => setBackgroundType("COLOR")} />
                Cor sólida
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="radio"
                  checked={backgroundType === "GRADIENT"}
                  onChange={() => setBackgroundType("GRADIENT")}
                />
                Degradê
              </label>
              <label className="flex items-center gap-1.5">
                <input type="radio" checked={backgroundType === "IMAGE"} onChange={() => setBackgroundType("IMAGE")} />
                Imagem
              </label>
            </div>
            {backgroundType === "IMAGE" ? (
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
            ) : (
              <div className="flex flex-wrap gap-4">
                <ColorField
                  label={backgroundType === "GRADIENT" ? "Cor 1" : "Cor de fundo"}
                  value={backgroundColor}
                  onChange={setBackgroundColor}
                />
                {backgroundType === "GRADIENT" && (
                  <ColorField label="Cor 2" value={backgroundColor2} onChange={setBackgroundColor2} />
                )}
              </div>
            )}
          </div>

          {uploadError && <p className="text-sm text-red-600">{uploadError}</p>}

          <div className="grid gap-3 sm:grid-cols-3">
            <FontSelect label="Fonte das categorias" value={categoryTitleFont} onChange={setCategoryTitleFont} />
            <FontSelect label="Fonte dos nomes dos pratos" value={productTitleFont} onChange={setProductTitleFont} />
            <FontSelect label="Fonte das descrições" value={descriptionFont} onChange={setDescriptionFont} />
          </div>

          <div>
            <label className="mb-1 block text-sm text-neutral-600">Molde dos cards de prato</label>
            <select
              value={cardStyle}
              onChange={(e) => setCardStyle(e.target.value)}
              className="w-full rounded-lg border px-3 py-2 text-sm"
            >
              {CARD_STYLES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm text-neutral-600">Efeito na tela</label>
            <select
              value={decoration}
              onChange={(e) => setDecoration(e.target.value)}
              className="w-full rounded-lg border px-3 py-2 text-sm"
            >
              {DECORATIONS.map((d) => (
                <option key={d.value} value={d.value}>
                  {d.label}
                </option>
              ))}
            </select>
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
        </div>

        <div className="lg:sticky lg:top-4 lg:self-start">
          <p className="mb-2 text-center text-xs font-medium uppercase text-neutral-400">Pré-visualização ao vivo</p>
          <div className="mx-auto w-[260px] rounded-[2.5rem] border-[10px] border-neutral-900 bg-neutral-900 shadow-xl">
            <div className="relative h-[520px] w-full overflow-hidden rounded-[1.75rem]" style={previewBg}>
              <div className="absolute left-1/2 top-0 z-10 h-5 w-24 -translate-x-1/2 rounded-b-xl bg-neutral-900" />
              <ThemeDecorations decoration={decoration} />
              <div className="relative z-[1] h-full space-y-4 overflow-y-auto pb-4">
                <div
                  className="flex h-16 flex-col items-center justify-center text-white"
                  style={{ backgroundColor: primaryColor }}
                >
                  <p className={`text-sm font-bold ${headingFontClassName(categoryTitleFont)}`}>
                    {bannerType === "text" ? bannerText || "Cardápio Digital" : "Cardápio Digital"}
                  </p>
                </div>
                <div className="space-y-4 px-4">
                  <div className="flex gap-2">
                    <span className="rounded-full px-3 py-1 text-xs font-medium text-white" style={{ backgroundColor: primaryColor }}>
                      Entradas
                    </span>
                    <span className="rounded-full border px-3 py-1 text-xs font-medium text-neutral-500">Principais</span>
                  </div>
                  <div className={`overflow-hidden rounded-xl bg-white/95 shadow ${cardStyle === "overlay" ? "relative" : ""}`}>
                    <div className="flex h-24 items-center justify-center bg-neutral-200 text-3xl">🍽️</div>
                    {cardStyle === "overlay" && (
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
                    )}
                    <div className={`space-y-1 p-3 ${cardStyle === "overlay" ? "absolute bottom-0 left-0 right-0 text-white" : ""}`}>
                      <p className={`text-sm font-semibold ${cardStyle === "overlay" ? "text-white" : "text-neutral-900"} ${headingFontClassName(productTitleFont)}`}>
                        Prato especial
                      </p>
                      {cardStyle !== "overlay" && (
                        <p className={`text-xs text-neutral-500 ${headingFontClassName(descriptionFont)}`}>
                          Descrição de exemplo do prato.
                        </p>
                      )}
                      <p className="text-sm font-bold" style={cardStyle === "overlay" ? undefined : { color: primaryColor }}>
                        12,50 €
                      </p>
                    </div>
                  </div>
                  <span
                    className="inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold text-white"
                    style={{ backgroundColor: secondaryColor }}
                  >
                    Mais pedido
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
