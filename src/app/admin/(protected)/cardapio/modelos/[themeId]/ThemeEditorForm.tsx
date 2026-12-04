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
  applyTheme,
} from "@/lib/actions/menu-themes";
import { HEADING_FONTS } from "@/lib/fonts";
import { PhoneMockup } from "@/components/PhoneMockup";
import { MenuView, type Category, type FeaturedGroupView } from "@/app/r/[slug]/m/[tableCode]/MenuView";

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
      {label && <label className="mb-1 block text-sm text-neutral-600">{label}</label>}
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

// Cor de texto opcional — null (padrão) ajusta sozinha pra ficar legível no
// fundo escolhido; o dono só liga "Personalizar" se quiser escolher a cor
// na mão.
function OptionalColorField({
  label,
  value,
  onChange,
  hint,
}: {
  label: string;
  value: string | null;
  onChange: (hex: string | null) => void;
  hint: string;
}) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="text-sm text-neutral-600">{label}</span>
        <label className="flex items-center gap-1.5 text-xs font-normal text-neutral-500">
          <input
            type="checkbox"
            checked={value !== null}
            onChange={(e) => onChange(e.target.checked ? "#1a1a1a" : null)}
          />
          Personalizar
        </label>
      </div>
      {value !== null ? (
        <ColorField label="" value={value} onChange={onChange} />
      ) : (
        <p className="text-xs text-neutral-400">{hint}</p>
      )}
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
  { value: "neve", label: "Neve caindo" },
  { value: "caixas_presente", label: "Caixas de presente caindo" },
  { value: "caixas_presente_neve", label: "Caixas de presente + neve caindo" },
  { value: "purpurina", label: "Brilho sutil (purpurina) caindo" },
  { value: "rosas", label: "Rosas vermelhas caindo" },
  { value: "flores", label: "Flores caindo" },
  { value: "outono", label: "Folhas de outono caindo" },
  { value: "coracoes", label: "Corações caindo" },
  { value: "estrelas", label: "Estrelinhas brilhantes caindo" },
];

const CARD_STYLES = [
  { value: "classic", label: "Clássico (foto em cima, texto embaixo)" },
  { value: "overlay", label: "Destaque (texto por cima da foto)" },
  { value: "lista", label: "Lista (nome e preço numa linha, foto pequena)" },
];

const BANNER_TYPES = [
  { value: "logo", label: "Logo + nome do restaurante" },
  { value: "text", label: "Frase grande" },
  { value: "carousel", label: "Carrossel de fotos (automático)" },
];

export function ThemeEditorForm({
  theme,
  isActive,
  restaurant,
  categories,
  featuredGroups,
}: {
  theme: MenuTheme;
  isActive: boolean;
  restaurant: {
    slug: string;
    id: string;
    name: string;
    brandColor: string;
    logoUrl: string | null;
    googleReviewUrl: string | null;
    address: string | null;
    openingHoursText: string | null;
  };
  categories: Category[];
  featuredGroups: FeaturedGroupView[];
}) {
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
  const [marqueeText, setMarqueeText] = useState(theme.marqueeText ?? "");
  const [categoryTitleColor, setCategoryTitleColor] = useState<string | null>(theme.categoryTitleColor);
  const [productTitleColor, setProductTitleColor] = useState<string | null>(theme.productTitleColor);
  const [descriptionColor, setDescriptionColor] = useState<string | null>(theme.descriptionColor);
  const [tagTextColor, setTagTextColor] = useState<string | null>(theme.tagTextColor);
  const [bannerBackgroundColor, setBannerBackgroundColor] = useState<string | null>(theme.bannerBackgroundColor);
  const [filterTextColor, setFilterTextColor] = useState<string | null>(theme.filterTextColor);

  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);
  const [applying, setApplying] = useState(false);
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
      marqueeText,
      categoryTitleColor,
      productTitleColor,
      descriptionColor,
      tagTextColor,
      bannerBackgroundColor,
      filterTextColor,
    });
    setPending(false);
    setSaved(true);
    router.refresh();
  }

  async function useThisTheme() {
    setApplying(true);
    await applyTheme(theme.id);
    setApplying(false);
    router.refresh();
  }

  // Tema "ao vivo" montado do estado do formulário (não do banco) — é o que
  // alimenta o mockup de celular, pra qualquer alteração aparecer na hora,
  // sem precisar salvar nem recarregar a página.
  const liveTheme = {
    id: theme.id,
    primaryColor,
    secondaryColor,
    backgroundType,
    backgroundColor,
    backgroundColor2,
    backgroundImageUrl,
    categoryTitleFont,
    productTitleFont,
    descriptionFont,
    cardStyle,
    decoration,
    bannerType: bannerType as "logo" | "text" | "carousel",
    bannerText: bannerText || null,
    bannerImageUrls,
    // layout/camada sazonal ainda não são editáveis aqui — só repassa o que
    // o tema já tem salvo, pra bater com o formato que o MenuView espera
    layoutKey: theme.layoutKey,
    bannerRibbonText: theme.bannerRibbonText,
    marqueeText: marqueeText || null,
    categoryTitleColor,
    productTitleColor,
    descriptionColor,
    tagTextColor,
    bannerBackgroundColor,
    filterTextColor,
  };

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
          {isActive ? (
            <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">
              Este é o tema ativo do seu cardápio agora.
            </p>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
              <span>Este modelo ainda é só um rascunho — não está sendo usado no seu cardápio.</span>
              <button
                onClick={useThisTheme}
                disabled={applying}
                className="shrink-0 rounded-lg bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-60"
              >
                {applying ? "Ativando..." : "Usar este modelo agora"}
              </button>
            </div>
          )}

          <div>
            <label className="mb-1 block text-sm text-neutral-600">Nome do modelo</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>

          <ColorField label="Cor principal (preços, botões, destaques)" value={primaryColor} onChange={setPrimaryColor} />
          <ColorField
            label={theme.layoutKey === "estiloso" ? "Cor secundária (detalhes, selos e faixa rolante)" : "Cor secundária (detalhes, selos)"}
            value={secondaryColor}
            onChange={setSecondaryColor}
          />

          {theme.layoutKey === "estiloso" && (
            <div>
              <label className="mb-1 block text-sm text-neutral-600">
                Textos da faixa rolante do herói (separados por vírgula)
              </label>
              <input
                value={marqueeText}
                onChange={(e) => setMarqueeText(e.target.value)}
                placeholder="Ex: Carnes nobres, Drinks autorais, Sobremesas da casa"
                className="w-full rounded-lg border px-3 py-2 text-sm"
              />
              <p className="mt-1 text-xs text-neutral-400">Em branco, usa os nomes das categorias do cardápio.</p>
            </div>
          )}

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
            <div className="mb-3">
              <OptionalColorField
                label="Cor de fundo do banner"
                value={bannerBackgroundColor}
                onChange={setBannerBackgroundColor}
                hint="Usa o padrão do modelo — independente da cor de fundo da página."
              />
            </div>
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

          <div className="grid gap-3 rounded-lg border p-3 sm:grid-cols-2">
            <p className="text-sm font-medium text-neutral-700 sm:col-span-2">Cor dos textos</p>
            <OptionalColorField
              label="Título das categorias"
              value={categoryTitleColor}
              onChange={setCategoryTitleColor}
              hint="Ajusta sozinho pra ficar legível no fundo escolhido."
            />
            <OptionalColorField
              label="Nome dos pratos"
              value={productTitleColor}
              onChange={setProductTitleColor}
              hint="Ajusta sozinho pra ficar legível no fundo escolhido."
            />
            <OptionalColorField
              label="Descrição dos pratos"
              value={descriptionColor}
              onChange={setDescriptionColor}
              hint="Ajusta sozinho pra ficar legível no fundo escolhido."
            />
            <OptionalColorField
              label="Tags (vegetariano, sem lactose...)"
              value={tagTextColor}
              onChange={setTagTextColor}
              hint="Usa um tom âmbar por padrão."
            />
            <OptionalColorField
              label="Filtros de categoria e dieta, abas do topo"
              value={filterTextColor}
              onChange={setFilterTextColor}
              hint="Cor quando NÃO está selecionado — ajusta sozinho pra ficar legível no fundo escolhido."
            />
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
          <p className="mb-2 text-center text-xs font-medium uppercase text-neutral-400">
            Pré-visualização ao vivo — cardápio de verdade
          </p>
          <PhoneMockup>
            <MenuView
              embedded
              previewMode
              restaurantSlug={restaurant.slug}
              restaurantId={restaurant.id}
              restaurantName={restaurant.name}
              brandColor={restaurant.brandColor}
              logoUrl={restaurant.logoUrl}
              googleReviewUrl={restaurant.googleReviewUrl}
              tableCode="preview"
              categories={categories}
              theme={liveTheme}
              featuredGroups={featuredGroups}
              address={restaurant.address}
              openingHoursText={restaurant.openingHoursText}
            />
          </PhoneMockup>
        </div>
      </div>
    </div>
  );
}
