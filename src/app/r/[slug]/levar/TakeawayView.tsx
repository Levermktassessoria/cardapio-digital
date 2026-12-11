"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { formatCents } from "@/lib/money";
import { computeUnitPriceCents } from "@/lib/modifier-pricing";
import { nextAvailableSlots, type BusinessHoursRow } from "@/lib/business-hours";
import { readableTextColor } from "@/lib/color";
import { resolveMenuDisplayStyle } from "@/lib/menu-display-style";
import { ThemeDecorations } from "@/components/ThemeDecorations";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { MenuBrowseGrid, MenuThemedBanner } from "@/components/MenuBrowseGrid";
import { trackAddToCart, trackOrderPlaced, trackViewContent } from "@/lib/track";
import type { Lang } from "@/lib/i18n";
import type { ResolvedTheme } from "@/lib/theme-resolve";
import type { Category, MenuItemView, ModifierGroupView, FeaturedGroupView, TrFn } from "@/app/r/[slug]/m/[tableCode]/MenuView";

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
type CartView = { id: string; items: CartItemView[]; totalCents: number };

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
}: {
  restaurantSlug: string;
  restaurantName: string;
  brandColor: string;
  logoUrl?: string | null;
  theme: ResolvedTheme | null;
  categories: Category[];
  featuredGroups?: FeaturedGroupView[];
  enabledLanguages?: string[];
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
  const [modalSelections, setModalSelections] = useState<Record<string, string[]>>({});
  const [addPending, setAddPending] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  function openItem(item: MenuItemView) {
    setSelectedItem(item);
    setModalSelections({});
    setAddError(null);
    trackViewContent({ restaurant: restaurantSlug, item_id: item.id, item_name: item.name });
  }

  function toggleOption(group: ModifierGroupView, optionId: string) {
    setModalSelections((prev) => {
      const current = prev[group.id] ?? [];
      if (group.allowMultiple) {
        const next = current.includes(optionId) ? current.filter((id) => id !== optionId) : [...current, optionId];
        return { ...prev, [group.id]: next };
      }
      return { ...prev, [group.id]: current.includes(optionId) ? [] : [optionId] };
    });
  }

  const modalUnitPriceCents = useMemo(() => {
    if (!selectedItem) return 0;
    const selectedModifiers: { priceCentsSnapshot: number; pricingModeSnapshot: "ADDITIVE" | "ABSOLUTE" }[] = [];
    for (const group of selectedItem.modifierGroups) {
      const selected = modalSelections[group.id] ?? [];
      for (const optionId of selected) {
        const option = group.options.find((o) => o.id === optionId);
        if (option) selectedModifiers.push({ priceCentsSnapshot: option.priceCents, pricingModeSnapshot: group.pricingMode });
      }
    }
    return computeUnitPriceCents(selectedItem.finalPriceCents, selectedModifiers);
  }, [selectedItem, modalSelections]);

  const missingRequiredGroup = useMemo(() => {
    if (!selectedItem) return null;
    return selectedItem.modifierGroups.find((g) => g.isRequired && (modalSelections[g.id] ?? []).length === 0) ?? null;
  }, [selectedItem, modalSelections]);

  async function confirmAdd() {
    if (!selectedItem) return;
    if (missingRequiredGroup) {
      setAddError(`Escolha uma opção em "${missingRequiredGroup.name}"`);
      return;
    }
    setAddPending(true);
    setAddError(null);
    const modifierOptionIds = Object.values(modalSelections).flat();
    const { ok, data } = await postJson("/api/takeaway/cart", {
      restaurantSlug,
      menuItemId: selectedItem.id,
      quantity: 1,
      modifierOptionIds,
    });
    setAddPending(false);
    if (!ok) {
      setAddError(data.error ?? "Erro ao adicionar.");
      return;
    }
    trackAddToCart({ item_id: selectedItem.id, item_name: selectedItem.name, value: modalUnitPriceCents / 100 });
    onAdded();
    setSelectedItem(null);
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
                    const checked = (modalSelections[group.id] ?? []).includes(option.id);
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => toggleOption(group, option.id)}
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

            {addError && <p className="mt-3 text-sm text-red-600">{addError}</p>}

            <div className="mt-4 flex gap-2">
              <button
                onClick={() => setSelectedItem(null)}
                className="touch-manipulation rounded-lg border px-4 py-2.5 text-sm text-neutral-600"
              >
                Cancelar
              </button>
              <button
                onClick={confirmAdd}
                disabled={addPending}
                className="flex-1 touch-manipulation rounded-lg px-4 py-2.5 text-sm font-medium text-white disabled:opacity-60"
                style={{ backgroundColor: accentColor }}
              >
                {addPending ? "A adicionar..." : `Adicionar · ${formatCents(modalUnitPriceCents)}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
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

  const slots = useMemo(
    () => nextAvailableSlots(businessHours, timezone, { leadTimeMinutes: 20, stepMinutes: 15, maxSlots: 40 }),
    [businessHours, timezone]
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
}: {
  order: OrderView;
  restaurantSlug: string;
  restaurantName: string;
  whatsappNumber: string | null;
}) {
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
    <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center p-6 text-center">
      <p className="text-3xl">✅</p>
      <h1 className="mt-2 text-lg font-semibold text-neutral-900">Pedido enviado!</h1>
      <p className="mt-1 text-sm text-neutral-600">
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
        className="mt-2 w-full touch-manipulation rounded-lg border px-4 py-2.5 text-sm font-medium text-neutral-700"
      >
        Acompanhar pedido
      </a>
    </div>
  );
}
