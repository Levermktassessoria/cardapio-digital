"use client";

import { useEffect, useMemo, useState } from "react";
import { formatCents } from "@/lib/money";
import { computeUnitPriceCents } from "@/lib/modifier-pricing";
import { nextAvailableSlots, type BusinessHoursRow } from "@/lib/business-hours";
import type { Category, MenuItemView, ModifierGroupView } from "@/app/r/[slug]/m/[tableCode]/MenuView";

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

type Step = "register" | "browse" | "confirmed";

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
  categories,
  businessHours,
  timezone,
  whatsappNumber,
  initialCustomer,
}: {
  restaurantSlug: string;
  restaurantName: string;
  brandColor: string;
  categories: Category[];
  businessHours: BusinessHoursRow[];
  timezone: string;
  whatsappNumber: string | null;
  initialCustomer: CustomerView | null;
}) {
  const [customer, setCustomer] = useState(initialCustomer);
  const [step, setStep] = useState<Step>(initialCustomer ? "browse" : "register");
  const [tab, setTab] = useState<"cardapio" | "carrinho">("cardapio");
  const [cart, setCart] = useState<CartView | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderView | null>(null);

  async function loadCart() {
    const res = await fetch(`/api/takeaway/cart?slug=${restaurantSlug}`, { cache: "no-store" });
    const data = await res.json();
    setCart(data.cart);
  }

  useEffect(() => {
    if (step === "browse") loadCart();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  if (step === "register") {
    return (
      <RegisterStep
        restaurantSlug={restaurantSlug}
        restaurantName={restaurantName}
        onRegistered={(c) => {
          setCustomer(c);
          setStep("browse");
        }}
      />
    );
  }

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
    <div className="mx-auto min-h-screen max-w-lg bg-neutral-50 pb-24">
      <header className="sticky top-0 z-10 border-b bg-white px-4 py-3">
        <p className="text-xs text-neutral-500">Pedido pra levar</p>
        <h1 className="text-lg font-semibold text-neutral-900">{restaurantName}</h1>
        <div className="mt-2 flex gap-2">
          <button
            onClick={() => setTab("cardapio")}
            className={`touch-manipulation rounded-full px-3 py-1.5 text-sm font-medium ${
              tab === "cardapio" ? "text-white" : "bg-neutral-100 text-neutral-600"
            }`}
            style={tab === "cardapio" ? { backgroundColor: brandColor } : undefined}
          >
            Cardápio
          </button>
          <button
            onClick={() => setTab("carrinho")}
            className={`touch-manipulation rounded-full px-3 py-1.5 text-sm font-medium ${
              tab === "carrinho" ? "text-white" : "bg-neutral-100 text-neutral-600"
            }`}
            style={tab === "carrinho" ? { backgroundColor: brandColor } : undefined}
          >
            Carrinho{cart && cart.items.length > 0 ? ` (${cart.items.reduce((s, i) => s + i.quantity, 0)})` : ""}
          </button>
        </div>
      </header>

      {tab === "cardapio" ? (
        <CardapioTab
          categories={categories}
          restaurantSlug={restaurantSlug}
          onAdded={loadCart}
        />
      ) : (
        <CarrinhoTab
          cart={cart}
          restaurantSlug={restaurantSlug}
          businessHours={businessHours}
          timezone={timezone}
          customer={customer!}
          onCartChanged={loadCart}
          onOrderConfirmed={(order) => {
            setConfirmedOrder(order);
            setStep("confirmed");
          }}
        />
      )}
    </div>
  );
}

function RegisterStep({
  restaurantSlug,
  restaurantName,
  onRegistered,
}: {
  restaurantSlug: string;
  restaurantName: string;
  onRegistered: (customer: CustomerView) => void;
}) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const { ok, data } = await postJson("/api/takeaway/customer", { restaurantSlug, name, phone, email });
    setPending(false);
    if (!ok) {
      setError(data.error ?? "Erro ao cadastrar.");
      return;
    }
    onRegistered(data.customer);
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center p-6">
      <h1 className="text-xl font-semibold text-neutral-900">{restaurantName}</h1>
      <p className="mt-1 text-sm text-neutral-500">Pedido pra levar — preencha seus dados pra começar.</p>
      <form onSubmit={submit} className="mt-6 space-y-3">
        <div>
          <label className="mb-1 block text-sm text-neutral-600">Nome</label>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-lg border px-3 py-2.5 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm text-neutral-600">Telefone</label>
          <input
            required
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Ex: +351 912 345 678"
            className="w-full rounded-lg border px-3 py-2.5 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm text-neutral-600">Email</label>
          <input
            required
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-lg border px-3 py-2.5 text-sm"
          />
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button
          disabled={pending}
          className="w-full touch-manipulation rounded-lg bg-neutral-900 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-60"
        >
          {pending ? "A continuar..." : "Continuar"}
        </button>
      </form>
    </div>
  );
}

function CardapioTab({
  categories,
  restaurantSlug,
  onAdded,
}: {
  categories: Category[];
  restaurantSlug: string;
  onAdded: () => void;
}) {
  const [selectedItem, setSelectedItem] = useState<MenuItemView | null>(null);
  const [modalSelections, setModalSelections] = useState<Record<string, string[]>>({});
  const [addPending, setAddPending] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  function openItem(item: MenuItemView) {
    setSelectedItem(item);
    setModalSelections({});
    setAddError(null);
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
    onAdded();
    setSelectedItem(null);
  }

  return (
    <div className="space-y-6 p-4">
      {categories.map((category) => (
        <div key={category.id}>
          <h2 className="mb-2 text-base font-semibold text-neutral-900">{category.name}</h2>
          <div className="space-y-2">
            {category.items.map((item) => (
              <button
                key={item.id}
                onClick={() => openItem(item)}
                className="flex w-full touch-manipulation items-center justify-between gap-3 rounded-xl border bg-white p-3 text-left"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-neutral-900">{item.name}</p>
                  {item.description && (
                    <p className="mt-0.5 line-clamp-2 text-xs text-neutral-500">{item.description}</p>
                  )}
                </div>
                <span className="shrink-0 text-sm font-semibold text-neutral-900">
                  {formatCents(item.finalPriceCents)}
                </span>
              </button>
            ))}
          </div>
        </div>
      ))}

      {selectedItem && (
        <div className="fixed inset-0 z-20 flex items-end bg-black/40 sm:items-center sm:justify-center" onClick={() => setSelectedItem(null)}>
          <div
            className="max-h-[85vh] w-full overflow-y-auto rounded-t-2xl bg-white p-4 sm:max-w-md sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-semibold text-neutral-900">{selectedItem.name}</h3>
            {selectedItem.description && <p className="mt-1 text-sm text-neutral-500">{selectedItem.description}</p>}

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
                          checked ? "border-neutral-900 bg-neutral-50" : ""
                        }`}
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
                className="flex-1 touch-manipulation rounded-lg bg-neutral-900 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-60"
              >
                {addPending ? "A adicionar..." : `Adicionar · ${formatCents(modalUnitPriceCents)}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function CarrinhoTab({
  cart,
  restaurantSlug,
  businessHours,
  timezone,
  customer,
  onCartChanged,
  onOrderConfirmed,
}: {
  cart: CartView | null;
  restaurantSlug: string;
  businessHours: BusinessHoursRow[];
  timezone: string;
  customer: CustomerView;
  onCartChanged: () => void;
  onOrderConfirmed: (order: OrderView) => void;
}) {
  const [pickupAt, setPickupAt] = useState("");
  const [notes, setNotes] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const slots = useMemo(
    () => nextAvailableSlots(businessHours, timezone, { leadTimeMinutes: 20, stepMinutes: 15, maxSlots: 40 }),
    [businessHours, timezone]
  );

  async function updateQuantity(itemId: string, quantity: number) {
    await fetch(`/api/takeaway/cart/items/${itemId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ quantity }),
    });
    onCartChanged();
  }

  async function submit() {
    if (!pickupAt) {
      setError("Escolha um horário de levantamento.");
      return;
    }
    setPending(true);
    setError(null);
    const { ok, data } = await postJson("/api/takeaway/submit", { restaurantSlug, pickupAt, notes });
    setPending(false);
    if (!ok) {
      setError(data.error ?? "Erro ao enviar pedido.");
      return;
    }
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

      <div className="rounded-xl border bg-white p-3 text-sm text-neutral-600">
        Cadastrado como <span className="font-medium text-neutral-900">{customer.name}</span> · {customer.phone}
      </div>

      <div className="flex items-center justify-between rounded-xl border bg-white p-3">
        <span className="text-sm text-neutral-600">Total</span>
        <span className="text-lg font-semibold text-neutral-900">{formatCents(cart.totalCents)}</span>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <button
        onClick={submit}
        disabled={pending}
        className="w-full touch-manipulation rounded-lg bg-neutral-900 px-4 py-3 text-sm font-medium text-white disabled:opacity-60"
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
