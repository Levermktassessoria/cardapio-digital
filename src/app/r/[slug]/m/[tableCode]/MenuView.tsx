"use client";

import { useEffect, useMemo, useState } from "react";
import { formatCents } from "@/lib/money";
import { trackAddToCart, trackOrderPlaced, trackViewContent } from "@/lib/track";

type MenuItemView = {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  priceCents: number;
  finalPriceCents: number;
  promotionTitle: string | null;
};

type Category = { id: string; name: string; items: MenuItemView[] };

type CartLine = { menuItemId: string; name: string; unitPriceCents: number; quantity: number };

type OrderStatusView = {
  id: string;
  status: string;
  createdAt: string;
  totalCents: number;
  items: { nameSnapshot: string; quantity: number }[];
};

const STATUS_LABEL: Record<string, string> = {
  RECEIVED: "Recebido",
  PREPARING: "Em preparação",
  READY: "Pronto",
  DELIVERED: "Entregue",
  CANCELLED: "Cancelado",
};

export function MenuView({
  restaurantSlug,
  restaurantId,
  restaurantName,
  brandColor,
  googleReviewUrl,
  tableCode,
  categories,
}: {
  restaurantSlug: string;
  restaurantId: string;
  restaurantName: string;
  brandColor: string;
  googleReviewUrl: string | null;
  tableCode: string;
  categories: Category[];
}) {
  const [tab, setTab] = useState<"menu" | "pedidos">("menu");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const [orders, setOrders] = useState<OrderStatusView[]>([]);

  useEffect(() => {
    trackViewContent({ restaurant: restaurantSlug });
  }, [restaurantSlug]);

  const cartTotalCents = useMemo(
    () => cart.reduce((sum, line) => sum + line.unitPriceCents * line.quantity, 0),
    [cart]
  );
  const cartCount = cart.reduce((sum, line) => sum + line.quantity, 0);

  function addToCart(item: MenuItemView) {
    setCart((prev) => {
      const existing = prev.find((l) => l.menuItemId === item.id);
      if (existing) {
        return prev.map((l) =>
          l.menuItemId === item.id ? { ...l, quantity: l.quantity + 1 } : l
        );
      }
      return [...prev, { menuItemId: item.id, name: item.name, unitPriceCents: item.finalPriceCents, quantity: 1 }];
    });
    trackAddToCart({ item_id: item.id, item_name: item.name, value: item.finalPriceCents / 100 });
  }

  function changeQuantity(menuItemId: string, delta: number) {
    setCart((prev) =>
      prev
        .map((l) => (l.menuItemId === menuItemId ? { ...l, quantity: l.quantity + delta } : l))
        .filter((l) => l.quantity > 0)
    );
  }

  async function submitOrder() {
    if (cart.length === 0) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tableCode,
          items: cart.map((l) => ({ menuItemId: l.menuItemId, quantity: l.quantity })),
        }),
      });
      if (!res.ok) throw new Error("Falha ao enviar pedido");
      trackOrderPlaced({ value: cartTotalCents / 100, currency: "EUR" });
      setConfirmation("Pedido enviado! Acompanhe em \"Meus pedidos\".");
      setCart([]);
      setTab("pedidos");
      await loadOrders();
    } catch {
      setConfirmation("Não foi possível enviar o pedido. Tente novamente.");
    } finally {
      setSubmitting(false);
    }
  }

  async function loadOrders() {
    const res = await fetch(
      `/api/orders?restaurantId=${restaurantId}&tableCode=${tableCode}&activeOnly=false`
    );
    if (!res.ok) return;
    const data = await res.json();
    setOrders(data.orders);
  }

  useEffect(() => {
    if (tab !== "pedidos") return;
    loadOrders();
    const interval = setInterval(loadOrders, 5000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  return (
    <div className="min-h-screen bg-neutral-50 pb-28">
      <header
        className="px-4 py-5 text-white"
        style={{ backgroundColor: brandColor }}
      >
        <h1 className="text-xl font-semibold">{restaurantName}</h1>
        <p className="text-sm opacity-80">Mesa: {tableCode}</p>
      </header>

      <nav className="sticky top-0 z-10 flex border-b bg-white">
        <button
          className={`flex-1 py-3 text-sm font-medium ${tab === "menu" ? "border-b-2" : "text-neutral-500"}`}
          style={tab === "menu" ? { borderColor: brandColor, color: brandColor } : undefined}
          onClick={() => setTab("menu")}
        >
          Cardápio
        </button>
        <button
          className={`flex-1 py-3 text-sm font-medium ${tab === "pedidos" ? "border-b-2" : "text-neutral-500"}`}
          style={tab === "pedidos" ? { borderColor: brandColor, color: brandColor } : undefined}
          onClick={() => setTab("pedidos")}
        >
          Meus pedidos
        </button>
      </nav>

      {tab === "menu" && (
        <main className="space-y-8 p-4">
          {categories.map((category) => (
            <section key={category.id}>
              <h2 className="mb-3 text-lg font-semibold text-neutral-900">{category.name}</h2>
              <div className="space-y-3">
                {category.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 rounded-xl border bg-white p-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-neutral-900">{item.name}</p>
                      {item.description && (
                        <p className="truncate text-sm text-neutral-500">{item.description}</p>
                      )}
                      {item.promotionTitle && (
                        <span className="mt-1 inline-block rounded bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                          {item.promotionTitle}
                        </span>
                      )}
                      <div className="mt-1 flex items-baseline gap-2">
                        <span className="font-semibold" style={{ color: brandColor }}>
                          {formatCents(item.finalPriceCents)}
                        </span>
                        {item.finalPriceCents !== item.priceCents && (
                          <span className="text-xs text-neutral-400 line-through">
                            {formatCents(item.priceCents)}
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      onClick={() => addToCart(item)}
                      className="shrink-0 rounded-full px-4 py-2 text-sm font-medium text-white"
                      style={{ backgroundColor: brandColor }}
                    >
                      Adicionar
                    </button>
                  </div>
                ))}
              </div>
            </section>
          ))}

          {googleReviewUrl && (
            <a
              href={`/r/${restaurantSlug}/avaliar`}
              className="block rounded-xl border border-dashed p-4 text-center text-sm text-neutral-600"
            >
              ⭐ Gostou? Deixe a sua avaliação
            </a>
          )}
        </main>
      )}

      {tab === "pedidos" && (
        <main className="space-y-3 p-4">
          {orders.length === 0 && (
            <p className="text-center text-sm text-neutral-500">Ainda não fez nenhum pedido.</p>
          )}
          {orders.map((order) => (
            <div key={order.id} className="rounded-xl border bg-white p-4">
              <div className="flex items-center justify-between">
                <span className="font-medium">
                  Pedido #{order.id.slice(-5).toUpperCase()}
                </span>
                <span
                  className="rounded-full px-2 py-1 text-xs font-medium text-white"
                  style={{ backgroundColor: brandColor }}
                >
                  {STATUS_LABEL[order.status] ?? order.status}
                </span>
              </div>
              <ul className="mt-2 text-sm text-neutral-600">
                {order.items.map((item, i) => (
                  <li key={i}>
                    {item.quantity}x {item.nameSnapshot}
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-right text-sm font-semibold">{formatCents(order.totalCents)}</p>
            </div>
          ))}
        </main>
      )}

      {tab === "menu" && cartCount > 0 && (
        <div className="fixed inset-x-0 bottom-0 border-t bg-white p-4 shadow-lg">
          {confirmation && <p className="mb-2 text-center text-sm">{confirmation}</p>}
          <button
            onClick={submitOrder}
            disabled={submitting}
            className="w-full rounded-xl py-3 font-semibold text-white disabled:opacity-60"
            style={{ backgroundColor: brandColor }}
          >
            {submitting
              ? "Enviando..."
              : `Enviar pedido · ${cartCount} ${cartCount === 1 ? "item" : "itens"} · ${formatCents(cartTotalCents)}`}
          </button>
          <div className="mt-2 flex flex-wrap gap-2">
            {cart.map((line) => (
              <span key={line.menuItemId} className="flex items-center gap-1 rounded-full bg-neutral-100 px-2 py-1 text-xs">
                {line.quantity}x {line.name}
                <button onClick={() => changeQuantity(line.menuItemId, -1)} className="px-1 text-neutral-500">
                  −
                </button>
                <button onClick={() => changeQuantity(line.menuItemId, 1)} className="px-1 text-neutral-500">
                  +
                </button>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
