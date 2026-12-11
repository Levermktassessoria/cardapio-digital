"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { formatCents } from "@/lib/money";
import { computeUnitPriceCents } from "@/lib/modifier-pricing";
import { nextAvailableSlots, DEFAULT_TAKEAWAY_LEAD_MINUTES, type BusinessHoursRow } from "@/lib/business-hours";
import { readableTextColor } from "@/lib/color";
import { resolveMenuDisplayStyle } from "@/lib/menu-display-style";
import { ThemeDecorations } from "@/components/ThemeDecorations";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { MenuBrowseGrid, MenuThemedBanner } from "@/components/MenuBrowseGrid";
import { CakeBuilderPreview } from "@/components/CakeBuilderPreview";
import { resolveWaitingScreenStyle } from "@/lib/waiting-screen-style";
import { trackAddToCart, trackOrderPlaced, trackViewContent } from "@/lib/track";
import type { Lang } from "@/lib/i18n";
import type { ResolvedTheme } from "@/lib/theme-resolve";
import type { Category, MenuItemView, ModifierGroupView, FeaturedGroupView, TrFn } from "@/app/r/[slug]/m/[tableCode]/MenuView";

const CAKE_DIMENSION_ORDER = ["MASSA", "RECHEIO", "ANDARES", "TAMANHO", "SABOR"] as const;
const CAKE_DIMENSION_LABEL: Record<string, string> = {
  MASSA: "Massa",
  RECHEIO: "Recheio",
  ANDARES: "Andares",
  TAMANHO: "Tamanho",
  SABOR: "Sabor",
};

type CustomerView = { id: string; name: string; phone: string; email: string };

type CartItemView = {
  id: string;
  menuItemId: string;
  quantity: number;
  unitPriceCents: number;
  notes: string | null;
  modifiers: { nameSnapshot: string; priceCentsSnapshot: number }[];
  menuItem: { name: string };
};
type CartView = {
  id: string;
  items: CartItemView[];
  totalCents: number;
  // Maior antecedência mínima entre as categorias presentes no carrinho —
  // ver MenuCategory.minAdvanceNoticeMinutes; já vem calculada pelo
  // servidor (GET /api/takeaway/cart), nunca confiar em cálculo no cliente.
  requiredLeadTimeMinutes: number;
};

type OrderView = {
  id: string;
  status: string;
  totalCents: number;
  pickupAt: string;
  items: { id: string; nameSnapshot: string; quantity: number }[];
};

type Step = "browse" | "confirmed";

async function postJson(url: string, body: unknown) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  return { ok: res.ok, data };
}

export function TakeawayView({
  restaurantSlug,
  restaurantName,
  brandColor,
  logoUrl = null,
  theme,
  categories,
  featuredGroups = [],
  enabledLanguages = [],
  translations = {},
  address = null,
  openingHoursText = null,
  businessHours,
  timezone,
  whatsappNumber,
  initialCustomer,
  waitingBackgroundColor = null,
  waitingButtonColor = "#ffffff",
}: {
  restaurantSlug: string;
  restaurantName: string;
  brandColor: string;
  logoUrl?: string | null;
  theme: ResolvedTheme | null;
  categories: Category[];
  featuredGroups?: FeaturedGroupView[];
  enabledLanguages?: string[];
  waitingBackgroundColor?: string | null;
  waitingButtonColor?: string;
  translations?: Record<string, Record<string, string>>;
  address?: string | null;
  openingHoursText?: string | null;
  businessHours: BusinessHoursRow[];
  timezone: string;
  whatsappNumber: string | null;
  initialCustomer: CustomerView | null;
}) {
  const [step, setStep] = useState<Step>("browse");
  const [tab, setTab] = useState<"cardapio" | "carrinho">("cardapio");
  const [cart, setCart] = useState<CartView | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderView | null>(null);

  // Navegar o cardápio nunca exigiu cadastro (o carrinho já é anônimo, por
  // cookie opaco) — só o checkout, no fim, precisa dos dados do cliente.
  async function loadCart() {
    const res = await fetch(`/api/takeaway/cart?slug=${restaurantSlug}`, { cache: "no-store" });
    const data = await res.json();
    setCart(data.cart);
  }

  useEffect(() => {
    loadCart();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Preferência de idioma própria do takeaway — chave de localStorage
  // separada da do salão (cardapio-lang-${slug}, sem sufixo) de propósito:
  // são fluxos diferentes (um sem mesa), não devem depender um do outro.
  const availableLanguages = useMemo(
    () => ["pt", ...enabledLanguages.filter((l) => l !== "pt")] as Lang[],
    [enabledLanguages]
  );
  const [lang, setLang] = useState<Lang>("pt");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(`cardapio-lang-${restaurantSlug}-levar`) as Lang | null;
      if (saved && availableLanguages.includes(saved)) setLang(saved);
    } catch {
      /* localStorage indisponível — fica em português */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function changeLang(next: Lang) {
    setLang(next);
    try {
      localStorage.setItem(`cardapio-lang-${restaurantSlug}-levar`, next);
    } catch {
      /* ignora falha ao persistir preferência de idioma */
    }
  }

  const tr: TrFn = (entityType, entityId, field, fallback) => {
    if (lang === "pt") return fallback;
    return translations[lang]?.[`${entityType}:${entityId}:${field}`] ?? fallback;
  };

  const { accentColor, filterTextColor } = resolveMenuDisplayStyle(theme, brandColor);
  const useThemeImage = theme?.backgroundType === "IMAGE" && !!theme.backgroundImageUrl;
  const pageBackgroundStyle: React.CSSProperties = theme
    ? useThemeImage
      ? { backgroundImage: `url(${theme.backgroundImageUrl})`, backgroundSize: "cover", backgroundPosition: "center" }
      : { backgroundColor: theme.backgroundColor || brandColor }
    : {};
  const stickyChromeStyle: React.CSSProperties = { backgroundColor: theme ? theme.backgroundColor : "#fafafa" };

  if (step === "confirmed" && confirmedOrder) {
    return (
      <ConfirmationStep
        order={confirmedOrder}
        restaurantSlug={restaurantSlug}
        restaurantName={restaurantName}
        whatsappNumber={whatsappNumber}
        waitingBackgroundColor={waitingBackgroundColor}
        waitingButtonColor={waitingButtonColor}
        brandColor={brandColor}
      />
    );
  }

  return (
    <div
      className={`relative mx-auto min-h-screen max-w-lg pb-24 ${!theme ? "bg-neutral-50" : ""}`}
      style={pageBackgroundStyle}
    >
      {theme && <ThemeDecorations decoration={theme.decoration} />}

      <LanguageSwitcher lang={lang} available={availableLanguages} onChange={changeLang} />

      <MenuThemedBanner
        theme={theme}
        restaurantName={restaurantName}
        logoUrl={logoUrl}
        brandColor={brandColor}
        address={address}
        openingHoursText={openingHoursText}
        fallbackSubtitle="Pedido pra levar"
        categories={categories}
        lang={lang}
        tr={tr}
        onSeeMenu={() => setTab("cardapio")}
      />

      <nav className={`sticky top-0 z-20 flex gap-2 p-2 ${theme ? "" : "border-b"}`} style={stickyChromeStyle}>
        <button
          onClick={() => setTab("cardapio")}
          className="flex-1 touch-manipulation rounded-lg py-2.5 text-sm font-medium transition-colors"
          style={
            tab === "cardapio"
              ? { backgroundColor: accentColor, color: readableTextColor(accentColor) }
              : { color: filterTextColor }
          }
        >
          Cardápio
        </button>
        <button
          onClick={() => setTab("carrinho")}
          className="flex-1 touch-manipulation rounded-lg py-2.5 text-sm font-medium transition-colors"
          style={
            tab === "carrinho"
              ? { backgroundColor: accentColor, color: readableTextColor(accentColor) }
              : { color: filterTextColor }
          }
        >
          Carrinho{cart && cart.items.length > 0 ? ` (${cart.items.reduce((s, i) => s + i.quantity, 0)})` : ""}
        </button>
      </nav>

      <div hidden={tab !== "cardapio"}>
        <CardapioTab
          categories={categories}
          featuredGroups={featuredGroups}
          theme={theme}
          brandColor={brandColor}
          lang={lang}
          tr={tr}
          restaurantSlug={restaurantSlug}
          accentColor={accentColor}
          onAdded={loadCart}
        />
      </div>
      <div hidden={tab !== "carrinho"}>
        <CarrinhoTab
          cart={cart}
          restaurantSlug={restaurantSlug}
          businessHours={businessHours}
          timezone={timezone}
          accentColor={accentColor}
          initialCustomer={initialCustomer}
          onCartChanged={loadCart}
          onOrderConfirmed={(order) => {
            setConfirmedOrder(order);
            setStep("confirmed");
          }}
        />
      </div>
    </div>
  );
}

// Seleção de modificadores + preço + validação + adicionar ao carrinho —
// compartilhado entre o modal normal (qualquer produto) e a tela cheia do
// construtor de bolo (item.isCakeBuilder): mesma lógica de preço/carrinho,
// só a apresentação visual muda.
function useModifierSelections(item: MenuItemView | null, restaurantSlug: string, onAdded: () => void) {
  const [selections, setSelections] = useState<Record<string, string[]>>({});
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSelections({});
    setError(null);
  }, [item?.id]);

  function toggleOption(group: ModifierGroupView, optionId: string) {
    setSelections((prev) => {
      const current = prev[group.id] ?? [];
      if (group.allowMultiple) {
        const next = current.includes(optionId) ? current.filter((id) => id !== optionId) : [...current, optionId];
        return { ...prev, [group.id]: next };
      }
      return { ...prev, [group.id]: current.includes(optionId) ? [] : [optionId] };
    });
  }

  const unitPriceCents = useMemo(() => {
    if (!item) return 0;
    const selectedModifiers: { priceCentsSnapshot: number; pricingModeSnapshot: "ADDITIVE" | "ABSOLUTE" }[] = [];
    for (const group of item.modifierGroups) {
      const selected = selections[group.id] ?? [];
      for (const optionId of selected) {
        const option = group.options.find((o) => o.id === optionId);
        if (option) selectedModifiers.push({ priceCentsSnapshot: option.priceCents, pricingModeSnapshot: group.pricingMode });
      }
    }
    return computeUnitPriceCents(item.finalPriceCents, selectedModifiers);
  }, [item, selections]);

  const missingRequiredGroup = useMemo(() => {
    if (!item) return null;
    return item.modifierGroups.find((g) => g.isRequired && (selections[g.id] ?? []).length === 0) ?? null;
  }, [item, selections]);

  async function confirmAdd(): Promise<boolean> {
    if (!item) return false;
    if (missingRequiredGroup) {
      setError(`Escolha uma opção em "${missingRequiredGroup.name}"`);
      return false;
    }
    setPending(true);
    setError(null);
    const modifierOptionIds = Object.values(selections).flat();
    const { ok, data } = await postJson("/api/takeaway/cart", {
      restaurantSlug,
      menuItemId: item.id,
      quantity: 1,
      modifierOptionIds,
    });
    setPending(false);
    if (!ok) {
      setError(data.error ?? "Erro ao adicionar.");
      return false;
    }
    trackAddToCart({ item_id: item.id, item_name: item.name, value: unitPriceCents / 100 });
    onAdded();
    return true;
  }

  return { selections, toggleOption, unitPriceCents, missingRequiredGroup, pending, error, confirmAdd };
}

function CardapioTab({
  categories,
  featuredGroups,
  theme,
  brandColor,
  lang,
  tr,
  restaurantSlug,
  accentColor,
  onAdded,
}: {
  categories: Category[];
  featuredGroups: FeaturedGroupView[];
  theme: ResolvedTheme | null;
  brandColor: string;
  lang: Lang;
  tr: TrFn;
  restaurantSlug: string;
  accentColor: string;
  onAdded: () => void;
}) {
  const { productFont, descriptionFont, productTitleColorOnCard, descriptionColorOnCard } = resolveMenuDisplayStyle(
    theme,
    brandColor
  );
  const [selectedItem, setSelectedItem] = useState<MenuItemView | null>(null);
  const [cakeBuilderItem, setCakeBuilderItem] = useState<MenuItemView | null>(null);

  const modal = useModifierSelections(selectedItem, restaurantSlug, onAdded);
  const builder = useModifierSelections(cakeBuilderItem, restaurantSlug, onAdded);

  function openItem(item: MenuItemView) {
    trackViewContent({ restaurant: restaurantSlug, item_id: item.id, item_name: item.name });
    // Grava no nosso banco também (não só Pixel/GA) — alimenta "mais vistos
    // no takeaway" e a taxa de conversão no Dashboard. Fogo-e-esquece: não
    // precisa bloquear a abertura do modal por isso.
    fetch("/api/menu-items/view", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemIds: [item.id], channel: "TAKEAWAY" }),
    }).catch(() => {
      /* contagem de visualização não é crítica — nunca atrapalha o cliente */
    });
    if (item.isCakeBuilder) {
      setCakeBuilderItem(item);
    } else {
      setSelectedItem(item);
    }
  }

  async function confirmAddModal() {
    if (await modal.confirmAdd()) setSelectedItem(null);
  }

  async function confirmAddBuilder() {
    if (await builder.confirmAdd()) setCakeBuilderItem(null);
  }

  return (
    <>
      <MenuBrowseGrid
        theme={theme}
        brandColor={brandColor}
        categories={categories}
        featuredGroups={featuredGroups}
        lang={lang}
        tr={tr}
        onItemSelect={openItem}
      />

      {selectedItem && (
        <div className="fixed inset-0 z-20 flex items-end bg-black/40 sm:items-center sm:justify-center" onClick={() => setSelectedItem(null)}>
          <div
            className="max-h-[85vh] w-full overflow-y-auto rounded-t-2xl bg-white p-4 sm:max-w-md sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className={`text-base font-semibold ${productFont}`} style={{ color: productTitleColorOnCard }}>
              {tr("MenuItem", selectedItem.id, "name", selectedItem.name)}
            </h3>
            {selectedItem.description && (
              <p className={`mt-1 text-sm ${descriptionFont}`} style={{ color: descriptionColorOnCard }}>
                {tr("MenuItem", selectedItem.id, "description", selectedItem.description)}
              </p>
            )}

            {selectedItem.modifierGroups.map((group) => (
              <div key={group.id} className="mt-4">
                <p className="mb-1.5 text-sm font-medium text-neutral-700">
                  {group.name} {group.isRequired && <span className="text-xs text-red-600">(obrigatório)</span>}
                </p>
                <div className="space-y-1.5">
                  {group.options.map((option) => {
                    const checked = (modal.selections[group.id] ?? []).includes(option.id);
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => modal.toggleOption(group, option.id)}
                        className={`flex w-full touch-manipulation items-center justify-between rounded-lg border px-3 py-2 text-sm ${
                          checked ? "bg-neutral-50" : ""
                        }`}
                        style={checked ? { borderColor: accentColor } : undefined}
                      >
                        <span>{option.name}</span>
                        <span className="text-neutral-500">
                          {option.priceCents > 0
                            ? `${group.pricingMode === "ADDITIVE" ? "+" : ""}${formatCents(option.priceCents)}`
                            : "Grátis"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}

            {modal.error && <p className="mt-3 text-sm text-red-600">{modal.error}</p>}

            <div className="mt-4 flex gap-2">
              <button
                onClick={() => setSelectedItem(null)}
                className="touch-manipulation rounded-lg border px-4 py-2.5 text-sm text-neutral-600"
              >
                Cancelar
              </button>
              <button
                onClick={confirmAddModal}
                disabled={modal.pending}
                className="flex-1 touch-manipulation rounded-lg px-4 py-2.5 text-sm font-medium text-white disabled:opacity-60"
                style={{ backgroundColor: accentColor }}
              >
                {modal.pending ? "A adicionar..." : `Adicionar · ${formatCents(modal.unitPriceCents)}`}
              </button>
            </div>
          </div>
        </div>
      )}

      {cakeBuilderItem && (
        <CakeBuilderScreen
          item={cakeBuilderItem}
          accentColor={accentColor}
          selections={builder.selections}
          toggleOption={builder.toggleOption}
          unitPriceCents={builder.unitPriceCents}
          missingRequiredGroup={builder.missingRequiredGroup}
          pending={builder.pending}
          error={builder.error}
          onClose={() => setCakeBuilderItem(null)}
          onConfirm={confirmAddBuilder}
        />
      )}
    </>
  );
}

function CakeBuilderScreen({
  item,
  accentColor,
  selections,
  toggleOption,
  unitPriceCents,
  missingRequiredGroup,
  pending,
  error,
  onClose,
  onConfirm,
}: {
  item: MenuItemView;
  accentColor: string;
  selections: Record<string, string[]>;
  toggleOption: (group: ModifierGroupView, optionId: string) => void;
  unitPriceCents: number;
  missingRequiredGroup: ModifierGroupView | null;
  pending: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: () => void;
}) {
  function selectedOption(group: ModifierGroupView) {
    const id = (selections[group.id] ?? [])[0];
    return group.options.find((o) => o.id === id) ?? null;
  }

  const dimensionGroups = new Map(
    item.modifierGroups.filter((g) => g.cakeDimension).map((g) => [g.cakeDimension as string, g])
  );
  const otherGroups = item.modifierGroups.filter((g) => !g.cakeDimension);

  const massaGroup = dimensionGroups.get("MASSA") ?? null;
  const recheioGroup = dimensionGroups.get("RECHEIO") ?? null;
  const andaresGroup = dimensionGroups.get("ANDARES") ?? null;
  const tamanhoGroup = dimensionGroups.get("TAMANHO") ?? null;
  const saborGroup = dimensionGroups.get("SABOR") ?? null;

  const tamanhoScale = useMemo(() => {
    if (!tamanhoGroup) return 1;
    const selected = selectedOption(tamanhoGroup);
    if (!selected) return 1;
    const index = tamanhoGroup.options.findIndex((o) => o.id === selected.id);
    const total = tamanhoGroup.options.length;
    if (total <= 1) return 1;
    return 0.7 + (1.3 - 0.7) * (index / (total - 1));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tamanhoGroup, selections]);

  const allRequiredChosen = !missingRequiredGroup;

  return (
    <div className="fixed inset-0 z-30 overflow-y-auto bg-white">
      <div className="mx-auto max-w-lg">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b bg-white p-3">
          <button onClick={onClose} className="touch-manipulation rounded-lg border px-3 py-1.5 text-sm text-neutral-600">
            ← Voltar
          </button>
          <p className="text-sm font-semibold text-neutral-900">{item.name}</p>
          <span className="w-16" />
        </div>

        <div className="border-b bg-neutral-50 p-4">
          <CakeBuilderPreview
            massaColor={massaGroup ? selectedOption(massaGroup)?.colorHex : null}
            recheioColor={recheioGroup ? selectedOption(recheioGroup)?.colorHex : null}
            tierCount={andaresGroup ? selectedOption(andaresGroup)?.tierCount ?? 1 : 1}
            scale={tamanhoScale}
            saborColor={saborGroup ? selectedOption(saborGroup)?.colorHex : null}
            saborImageUrl={saborGroup ? selectedOption(saborGroup)?.imageUrl : null}
            accentColor={accentColor}
          />
        </div>

        <div className="p-4">
          {item.description && <p className="mb-4 text-sm text-neutral-600">{item.description}</p>}

          {CAKE_DIMENSION_ORDER.map((dimension) => {
            const group = dimensionGroups.get(dimension);
            if (!group) return null;
            return (
              <div key={group.id} className="mb-5">
                <p className="mb-2 text-sm font-semibold text-neutral-800">
                  {CAKE_DIMENSION_LABEL[dimension]}
                  {group.isRequired && <span className="ml-1 text-xs font-normal text-red-600">(obrigatório)</span>}
                </p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {group.options.map((option) => {
                    const checked = (selections[group.id] ?? []).includes(option.id);
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => toggleOption(group, option.id)}
                        className={`touch-manipulation rounded-xl border p-3 text-left text-sm ${checked ? "bg-neutral-50" : ""}`}
                        style={checked ? { borderColor: accentColor, borderWidth: 2 } : undefined}
                      >
                        <span
                          className="mb-1.5 block h-6 w-6 rounded-full border"
                          style={{ backgroundColor: option.colorHex ?? "#e5e5e5" }}
                        />
                        <span className="block font-medium text-neutral-900">{option.name}</span>
                        <span className="block text-neutral-500">
                          {option.priceCents > 0
                            ? `${group.pricingMode === "ADDITIVE" ? "+" : ""}${formatCents(option.priceCents)}`
                            : "Incluso"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {otherGroups.map((group) => (
            <div key={group.id} className="mb-5">
              <p className="mb-2 text-sm font-semibold text-neutral-800">
                {group.name} {group.isRequired && <span className="text-xs font-normal text-red-600">(obrigatório)</span>}
              </p>
              <div className="space-y-1.5">
                {group.options.map((option) => {
                  const checked = (selections[group.id] ?? []).includes(option.id);
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => toggleOption(group, option.id)}
                      className={`flex w-full touch-manipulation items-center justify-between rounded-lg border px-3 py-2 text-sm ${checked ? "bg-neutral-50" : ""}`}
                      style={checked ? { borderColor: accentColor } : undefined}
                    >
                      <span>{option.name}</span>
                      <span className="text-neutral-500">
                        {option.priceCents > 0
                          ? `${group.pricingMode === "ADDITIVE" ? "+" : ""}${formatCents(option.priceCents)}`
                          : "Grátis"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          {error && <p className="mb-3 text-sm text-red-600">{error}</p>}

          <button
            onClick={onConfirm}
            disabled={pending || !allRequiredChosen}
            className="w-full touch-manipulation rounded-lg px-4 py-3 text-sm font-medium text-white disabled:opacity-60"
            style={{ backgroundColor: accentColor }}
          >
            {pending
              ? "A adicionar..."
              : !allRequiredChosen
                ? "Escolha todas as opções acima"
                : `Adicionar ao carrinho · ${formatCents(unitPriceCents)}`}
          </button>
        </div>
      </div>
    </div>
  );
}

// Telefone primeiro de propósito: é a chave que identifica um cliente que
// já pediu antes (ver /api/takeaway/customer/lookup) — digitando o
// telefone de quem já é cadastrado, nome/email preenchem sozinhos.
function CarrinhoTab({
  cart,
  restaurantSlug,
  businessHours,
  timezone,
  accentColor,
  initialCustomer,
  onCartChanged,
  onOrderConfirmed,
}: {
  cart: CartView | null;
  restaurantSlug: string;
  businessHours: BusinessHoursRow[];
  timezone: string;
  accentColor: string;
  initialCustomer: CustomerView | null;
  onCartChanged: () => void;
  onOrderConfirmed: (order: OrderView) => void;
}) {
  const [phone, setPhone] = useState(initialCustomer?.phone ?? "");
  const [name, setName] = useState(initialCustomer?.name ?? "");
  const [email, setEmail] = useState(initialCustomer?.email ?? "");
  const [foundExisting, setFoundExisting] = useState(!!initialCustomer);
  const [lookupPending, setLookupPending] = useState(false);
  const [pickupAt, setPickupAt] = useState("");
  const [notes, setNotes] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lookupTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const requiredLeadTimeMinutes = cart?.requiredLeadTimeMinutes ?? DEFAULT_TAKEAWAY_LEAD_MINUTES;
  const slots = useMemo(
    () =>
      nextAvailableSlots(businessHours, timezone, {
        leadTimeMinutes: requiredLeadTimeMinutes,
        stepMinutes: 15,
        maxSlots: 40,
        maxDaysAhead: Math.max(7, Math.ceil(requiredLeadTimeMinutes / (24 * 60)) + 5),
      }),
    [businessHours, timezone, requiredLeadTimeMinutes]
  );

  async function lookupCustomer(value: string) {
    setLookupPending(true);
    try {
      const res = await fetch(
        `/api/takeaway/customer/lookup?restaurantSlug=${restaurantSlug}&phone=${encodeURIComponent(value)}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const data = await res.json();
        if (data.customer) {
          setName(data.customer.name);
          setEmail(data.customer.email);
          setFoundExisting(true);
        } else {
          setFoundExisting(false);
        }
      }
    } finally {
      setLookupPending(false);
    }
  }

  function onPhoneChange(value: string) {
    setPhone(value);
    setFoundExisting(false);
    if (lookupTimer.current) clearTimeout(lookupTimer.current);
    // só busca com dígitos suficientes pra ser um telefone de verdade —
    // evita bater no servidor a cada tecla digitada
    const digits = value.replace(/\D/g, "");
    if (digits.length < 9) return;
    lookupTimer.current = setTimeout(() => lookupCustomer(value), 400);
  }

  async function updateQuantity(itemId: string, quantity: number) {
    await fetch(`/api/takeaway/cart/items/${itemId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ quantity }),
    });
    onCartChanged();
  }

  async function submit() {
    if (!cart) return;
    if (!name.trim() || !phone.trim() || !email.trim()) {
      setError("Preencha nome, telefone e email.");
      return;
    }
    if (!pickupAt) {
      setError("Escolha um horário de levantamento.");
      return;
    }
    setPending(true);
    setError(null);

    const customerRes = await postJson("/api/takeaway/customer", { restaurantSlug, name, phone, email });
    if (!customerRes.ok) {
      setPending(false);
      setError(customerRes.data.error ?? "Erro ao salvar seus dados.");
      return;
    }

    const { ok, data } = await postJson("/api/takeaway/submit", {
      restaurantSlug,
      pickupAt,
      notes,
      paymentMethod: "PAY_AT_PICKUP",
    });
    setPending(false);
    if (!ok) {
      setError(data.error ?? "Erro ao enviar pedido.");
      return;
    }
    trackOrderPlaced({ value: cart.totalCents / 100, currency: "EUR" });
    onOrderConfirmed(data.order);
  }

  if (!cart || cart.items.length === 0) {
    return (
      <div className="p-4">
        <p className="rounded-xl border bg-white px-4 py-6 text-center text-sm text-neutral-400">
          Carrinho vazio — volte pro cardápio e adicione alguns pratos.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4 p-4">
      <div className="space-y-2">
        {cart.items.map((item) => (
          <div key={item.id} className="rounded-xl border bg-white p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-neutral-900">{item.menuItem.name}</p>
                {item.modifiers.length > 0 && (
                  <p className="text-xs text-neutral-500">{item.modifiers.map((m) => m.nameSnapshot).join(", ")}</p>
                )}
              </div>
              <span className="shrink-0 text-sm font-semibold text-neutral-900">
                {formatCents(item.unitPriceCents * item.quantity)}
              </span>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <button
                onClick={() => updateQuantity(item.id, item.quantity - 1)}
                className="touch-manipulation rounded-lg border px-2.5 py-1 text-sm"
              >
                −
              </button>
              <span className="w-6 text-center text-sm">{item.quantity}</span>
              <button
                onClick={() => updateQuantity(item.id, item.quantity + 1)}
                className="touch-manipulation rounded-lg border px-2.5 py-1 text-sm"
              >
                +
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-xl border bg-white p-3">
        <label className="mb-1.5 block text-sm font-medium text-neutral-700">Seus dados</label>
        <div className="space-y-2">
          <div>
            <input
              required
              type="tel"
              value={phone}
              onChange={(e) => onPhoneChange(e.target.value)}
              placeholder="Telefone — ex: +351 912 345 678"
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
            {lookupPending && <p className="mt-1 text-xs text-neutral-400">A verificar...</p>}
            {!lookupPending && foundExisting && (
              <p className="mt-1 text-xs text-green-700">Encontramos seu cadastro — dados preenchidos abaixo.</p>
            )}
          </div>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nome"
            className="w-full rounded-lg border px-3 py-2 text-sm"
          />
          <input
            required
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
            className="w-full rounded-lg border px-3 py-2 text-sm"
          />
        </div>
      </div>

      <div className="rounded-xl border bg-white p-3">
        <label className="mb-1.5 block text-sm font-medium text-neutral-700">Forma de pagamento</label>
        <div className="space-y-2">
          <label
            className="flex items-center gap-2 rounded-lg border p-2.5 text-sm"
            style={{ borderColor: accentColor }}
          >
            <input type="radio" checked readOnly />
            Pagar no levantamento
          </label>
          <label className="flex items-center gap-2 rounded-lg border p-2.5 text-sm text-neutral-400">
            <input type="radio" disabled />
            Cartão online (em breve)
          </label>
        </div>
      </div>

      <div className="rounded-xl border bg-white p-3">
        <label className="mb-1.5 block text-sm font-medium text-neutral-700">Horário de levantamento</label>
        {slots.length === 0 ? (
          <p className="text-sm text-neutral-500">Nenhum horário disponível no momento.</p>
        ) : (
          <select
            value={pickupAt}
            onChange={(e) => setPickupAt(e.target.value)}
            className="w-full rounded-lg border px-3 py-2 text-sm"
          >
            <option value="">Escolha um horário</option>
            {slots.map((slot) => (
              <option key={slot.toISOString()} value={slot.toISOString()}>
                {slot.toLocaleString("pt-PT", {
                  weekday: "short",
                  day: "2-digit",
                  month: "2-digit",
                  hour: "2-digit",
                  minute: "2-digit",
                  timeZone: timezone,
                })}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="rounded-xl border bg-white p-3">
        <label className="mb-1.5 block text-sm font-medium text-neutral-700">Observações (opcional)</label>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={2}
          className="w-full rounded-lg border px-3 py-2 text-sm"
        />
      </div>

      <div className="flex items-center justify-between rounded-xl border bg-white p-3">
        <span className="text-sm text-neutral-600">Total</span>
        <span className="text-lg font-semibold text-neutral-900">{formatCents(cart.totalCents)}</span>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <button
        onClick={submit}
        disabled={pending}
        className="w-full touch-manipulation rounded-lg px-4 py-3 text-sm font-medium text-white disabled:opacity-60"
        style={{ backgroundColor: accentColor }}
      >
        {pending ? "A enviar..." : "Confirmar pedido — pagar no levantamento"}
      </button>
    </div>
  );
}

function ConfirmationStep({
  order,
  restaurantSlug,
  restaurantName,
  whatsappNumber,
  waitingBackgroundColor,
  waitingButtonColor,
  brandColor,
}: {
  order: OrderView;
  restaurantSlug: string;
  restaurantName: string;
  whatsappNumber: string | null;
  waitingBackgroundColor: string | null;
  waitingButtonColor: string;
  brandColor: string;
}) {
  const waitingStyle = resolveWaitingScreenStyle({ waitingBackgroundColor, waitingButtonColor, brandColor });
  const whatsappHref = useMemo(() => {
    if (!whatsappNumber) return null;
    const digits = whatsappNumber.replace(/\D/g, "");
    if (!digits) return null;
    const lines = [
      `Pedido pra levar — ${restaurantName}`,
      ...order.items.map((i) => `${i.quantity}x ${i.nameSnapshot}`),
      `Total: ${formatCents(order.totalCents)}`,
      `Levantamento: ${new Date(order.pickupAt).toLocaleString("pt-PT")}`,
    ];
    return `https://wa.me/${digits}?text=${encodeURIComponent(lines.join("\n"))}`;
  }, [whatsappNumber, order, restaurantName]);

  return (
    <div
      className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center p-6 text-center"
      style={{ backgroundColor: waitingStyle.backgroundColor, color: waitingStyle.textColor }}
    >
      <p className="text-3xl">✅</p>
      <h1 className="mt-2 text-lg font-semibold">Pedido enviado!</h1>
      <p className="mt-1 text-sm opacity-80">
        Aguardando o restaurante aceitar — assim que aceitar, seu pedido vai direto pra cozinha.
      </p>

      <div className="mt-4 w-full rounded-xl border bg-white p-4 text-left text-sm">
        <ul className="space-y-1 text-neutral-700">
          {order.items.map((item) => (
            <li key={item.id}>
              {item.quantity}x {item.nameSnapshot}
            </li>
          ))}
        </ul>
        <div className="mt-2 flex items-center justify-between border-t pt-2 font-medium text-neutral-900">
          <span>Total (pagar no levantamento)</span>
          <span>{formatCents(order.totalCents)}</span>
        </div>
      </div>

      {whatsappHref && (
        <a
          href={whatsappHref}
          target="_blank"
          rel="noreferrer"
          className="mt-4 w-full touch-manipulation rounded-lg bg-green-600 px-4 py-2.5 text-sm font-medium text-white"
        >
          Mandar pedido pro WhatsApp
        </a>
      )}

      <a
        href={`/r/${restaurantSlug}/levar/pedido/${order.id}`}
        className="mt-2 w-full touch-manipulation rounded-lg px-4 py-2.5 text-sm font-medium"
        style={{ backgroundColor: waitingStyle.buttonColor, color: waitingStyle.buttonTextColor }}
      >
        Acompanhar pedido
      </a>
    </div>
  );
}
