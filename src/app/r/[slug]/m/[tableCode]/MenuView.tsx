"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { formatCents } from "@/lib/money";
import { trackAddToCart, trackOrderPlaced, trackViewContent } from "@/lib/track";
import { computeUnitPriceCents } from "@/lib/modifier-pricing";
import { headingFontClassName } from "@/lib/fonts";
import { readableTextColor } from "@/lib/color";
import { ThemeDecorations } from "@/components/ThemeDecorations";
import { ThemeBanner } from "@/components/ThemeBanner";
import { HeroEstiloso, HeroLuxo, HeroClassico } from "@/components/MenuHeroes";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { t, type Lang } from "@/lib/i18n";

type MenuThemeView = {
  id: string;
  primaryColor: string;
  secondaryColor: string;
  backgroundType: "COLOR" | "GRADIENT" | "IMAGE";
  backgroundColor: string;
  backgroundColor2: string | null;
  backgroundImageUrl: string | null;
  categoryTitleFont: string;
  productTitleFont: string;
  descriptionFont: string;
  cardStyle: string;
  decoration: string;
  bannerType: "logo" | "text" | "carousel";
  bannerText: string | null;
  bannerImageUrls: string[];
  // "estiloso" | "luxo" | "classico" | null (sem layout específico, visual
  // de sempre) — já resolvido (camada sazonal já aplicada) por resolveTheme()
  layoutKey: string | null;
  // frase cursiva acima do título do hero (ex.: "Boas Festas"), vinda do
  // tema sazonal ativo, se algum
  bannerRibbonText: string | null;
  // textos customizados da faixa rolante do herói Estiloso (separados por
  // vírgula) — null usa os nomes das categorias automaticamente
  marqueeText: string | null;
  // cores de texto customizadas — null usa a cor automática (ver
  // readableTextColor) ou o padrão de cada lugar (ver *TextColor abaixo)
  categoryTitleColor: string | null;
  productTitleColor: string | null;
  descriptionColor: string | null;
  tagTextColor: string | null;
  bannerBackgroundColor: string | null;
  filterTextColor: string | null;
};

export type ModifierOptionView = { id: string; name: string; priceCents: number };
export type ModifierGroupView = {
  id: string;
  name: string;
  isRequired: boolean;
  allowMultiple: boolean;
  pricingMode: "ADDITIVE" | "ABSOLUTE";
  options: ModifierOptionView[];
};

type MenuTagView = { id: string; name: string; description: string | null };

export type MenuItemView = {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  modelGlbUrl: string | null;
  modelUsdzUrl: string | null;
  priceCents: number;
  finalPriceCents: number;
  promotionTitle: string | null;
  promotionId: string | null;
  promotionBadgeColor: string | null;
  featuredGroupId: string | null;
  dietaryTags: string[];
  tags: MenuTagView[];
  modifierGroups: ModifierGroupView[];
};

export type Category = {
  id: string;
  name: string;
  description: string | null;
  isActiveNow: boolean;
  items: MenuItemView[];
};

export type FeaturedGroupView = { id: string; name: string; description: string | null };
export type { MenuThemeView };

type CartItemView = {
  id: string;
  menuItemId: string;
  quantity: number;
  unitPriceCents: number;
  notes: string | null;
  modifiers: { nameSnapshot: string; priceCentsSnapshot: number }[];
  menuItem: { name: string };
};

type OrderStatusView = {
  id: string;
  status: string;
  createdAt: string;
  totalCents: number;
  items: { id: string; nameSnapshot: string; quantity: number; status: string }[];
};

type CancellationReasonView = { id: string; label: string };

// Fluxo de cancelamento do cliente (só aparece enquanto o pedido está
// "RECEIVED" — a cozinha/balcão ainda não começou a preparar nada):
// 1) motivo (múltipla escolha + nota opcional) → 2) pedido inteiro ou só
// um/uns pratos → 3) (se for prato) escolher quais → 4) tem certeza?
type CancelFlowStep = "reason" | "scope" | "items" | "confirm";
type CancelFlow = {
  orderId: string;
  step: CancelFlowStep;
  scope: "ORDER" | "ITEM" | null;
  selectedReasonIds: string[];
  note: string;
  selectedItemIds: string[];
};

type TrFn = (entityType: string, entityId: string, field: string, fallback: string) => string;

function TagBadges({ tags, tr, color }: { tags: MenuTagView[]; tr: TrFn; color: string }) {
  if (tags.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {tags.map((tag) => {
        const description = tag.description ? tr("MenuTag", tag.id, "description", tag.description) : null;
        return (
          <span
            key={tag.id}
            title={description ?? undefined}
            className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium"
            style={{ color }}
          >
            {tr("MenuTag", tag.id, "name", tag.name)}
            {description && <span className="ml-1 text-amber-500">ⓘ</span>}
          </span>
        );
      })}
    </div>
  );
}

export function MenuView({
  restaurantSlug,
  restaurantId,
  restaurantName,
  brandColor,
  logoUrl,
  googleReviewUrl,
  tableCode,
  categories: initialCategories,
  theme,
  featuredGroups: initialFeaturedGroups = [],
  enabledLanguages = [],
  translations = {},
  previewMode = false,
  embedded = false,
  address = null,
  openingHoursText = null,
  isStaffOrderTable = false,
}: {
  restaurantSlug: string;
  restaurantId: string;
  restaurantName: string;
  brandColor: string;
  logoUrl?: string | null;
  googleReviewUrl: string | null;
  tableCode: string;
  categories: Category[];
  theme?: MenuThemeView | null;
  featuredGroups?: FeaturedGroupView[];
  enabledLanguages?: string[];
  translations?: Record<string, Record<string, string>>;
  previewMode?: boolean;
  // Clássico (hero com morada/horário) — opcionais, a linha some no hero
  // se vierem vazios
  address?: string | null;
  openingHoursText?: string | null;
  // true quando renderizado dentro do mockup de celular (Central de
  // modelos, pré-visualização ao vivo) — troca unidades/posicionamento que
  // assumem o viewport real da tela (min-h-screen, position:fixed, 90vh)
  // por versões que respeitam o tamanho do próprio mockup.
  embedded?: boolean;
  // "Balcão" (Cardápio → Fazer pedido manualmente) nunca passa pela
  // aprovação de sessão — não tem QR, ninguém "chega" nela de verdade.
  isStaffOrderTable?: boolean;
}) {
  const availableLanguages = useMemo(
    () => ["pt", ...enabledLanguages.filter((l) => l !== "pt")] as Lang[],
    [enabledLanguages]
  );
  const [lang, setLang] = useState<Lang>("pt");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(`cardapio-lang-${restaurantSlug}`) as Lang | null;
      if (saved && availableLanguages.includes(saved)) setLang(saved);
    } catch {
      /* localStorage indisponível — fica em português */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function changeLang(next: Lang) {
    setLang(next);
    try {
      localStorage.setItem(`cardapio-lang-${restaurantSlug}`, next);
    } catch {
      /* ignora falha ao persistir preferência de idioma */
    }
  }

  const tr: TrFn = (entityType, entityId, field, fallback) => {
    if (lang === "pt") return fallback;
    return translations[lang]?.[`${entityType}:${entityId}:${field}`] ?? fallback;
  };

  const accentColor = theme?.primaryColor ?? brandColor;
  const categoryFont = headingFontClassName(theme?.categoryTitleFont ?? "default");
  const productFont = headingFontClassName(theme?.productTitleFont ?? "default");
  const descriptionFont = headingFontClassName(theme?.descriptionFont ?? "default");
  const cardStyle = theme?.cardStyle ?? "classic";
  // Cores de texto — por padrão (dono não personalizou) se ajustam sozinhas
  // pra ficar legível em cima do fundo do tema; em cima de um card branco
  // (molde "classic"), o padrão continua escuro, já que o card é sempre
  // branco independente da cor de fundo da página.
  const pageTextDefault = readableTextColor(theme?.backgroundColor ?? "#fafafa");
  const categoryTitleColor = theme?.categoryTitleColor ?? pageTextDefault;
  const productTitleColorOnPage = theme?.productTitleColor ?? pageTextDefault;
  const productTitleColorOnCard = theme?.productTitleColor ?? "#171717";
  const descriptionColorOnPage = theme?.descriptionColor ?? pageTextDefault;
  const descriptionColorOnCard = theme?.descriptionColor ?? "#737373";
  const tagTextColor = theme?.tagTextColor ?? "#92400e";
  // chips de categoria, tags de dieta (sem lactose, vegano...) e abas
  // Cardápio/Meus pedidos — cor quando NÃO selecionado/ativo (selecionado
  // já usa accentColor, isso aqui só evita o cinza apagado padrão)
  const filterTextColor = theme?.filterTextColor ?? pageTextDefault;
  const layoutKey = theme?.layoutKey ?? null;
  // Aparência de chips/títulos varia por layout (Estiloso: caixa alta e
  // ousada; Luxo: centrado e itálico; Clássico: centrado, cor de destaque) —
  // mantém o estilo "classic" atual como padrão pros temas sem layoutKey.
  function categoryChipClassName() {
    if (layoutKey === "estiloso") return `shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold uppercase tracking-wide ${categoryFont}`;
    if (layoutKey === "luxo") return "shrink-0 border-0 px-3 py-1.5 text-xs font-medium uppercase tracking-[0.14em]";
    return "shrink-0 rounded-full border px-3 py-1.5 text-sm font-medium";
  }
  function categoryChipStyle(isActive: boolean): React.CSSProperties {
    if (layoutKey === "luxo") {
      return isActive ? { color: accentColor, boxShadow: `inset 0 -1px ${accentColor}` } : { color: filterTextColor };
    }
    return isActive
      ? { backgroundColor: accentColor, borderColor: accentColor, color: "white" }
      : { borderColor: `${filterTextColor}4d`, color: filterTextColor };
  }
  function sectionHeadingClassName() {
    if (layoutKey === "estiloso") return `text-lg font-extrabold uppercase ${categoryFont}`;
    if (layoutKey === "luxo") return `text-2xl font-medium italic ${categoryFont}`;
    if (layoutKey === "classico") return `text-xl font-normal ${categoryFont}`;
    return `text-lg font-semibold ${categoryFont}`;
  }
  function sectionHeadingStyle(): React.CSSProperties {
    if (theme?.categoryTitleColor) return { color: theme.categoryTitleColor };
    if (layoutKey === "classico") return { color: accentColor };
    return { color: categoryTitleColor };
  }
  const sectionIsCentered = layoutKey === "luxo" || layoutKey === "classico";
  const pageBackground: React.CSSProperties = theme
    ? theme.backgroundType === "IMAGE" && theme.backgroundImageUrl
      ? { backgroundImage: `url(${theme.backgroundImageUrl})`, backgroundSize: "cover", backgroundPosition: "center" }
      : theme.backgroundType === "GRADIENT"
        ? { background: `linear-gradient(160deg, ${theme.backgroundColor}, ${theme.backgroundColor2 || theme.backgroundColor})` }
        : { backgroundColor: theme.backgroundColor }
    : { backgroundColor: "#fafafa" };
  // A barra Cardápio/Meus pedidos fica "sticky" (gruda no topo ao rolar) —
  // precisa de um fundo 100% opaco, sem depender de blur/transparência
  // (que pode falhar ou renderizar diferente em alguns navegadores): sem
  // isso, o texto dos produtos que passam por baixo dela ao rolar fica
  // visível por trás, embaralhado com "Cardápio"/"Meus pedidos".
  const stickyChromeStyle: React.CSSProperties = {
    backgroundColor: theme ? theme.backgroundColor : "#fafafa",
  };
  const [categories, setCategories] = useState(initialCategories);
  const [featuredGroups, setFeaturedGroups] = useState(initialFeaturedGroups);
  const [tab, setTab] = useState<"menu" | "pedidos">("menu");
  const [cartItems, setCartItems] = useState<CartItemView[]>([]);
  const [activeCategory, setActiveCategory] = useState(categories[0]?.id);
  const [search, setSearch] = useState("");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState<string | null>(null);
  // "closed" = carrinho fechado; "review" = etapa de revisar o pedido (com
  // quantidade/lixeira/duplicar por item); "confirmSubmit" = popup final
  // antes de enviar pra cozinha de verdade
  const [cartStep, setCartStep] = useState<"closed" | "review" | "confirmSubmit">("closed");
  const [orders, setOrders] = useState<OrderStatusView[]>([]);
  const [callSent, setCallSent] = useState<{ type: "WAITER" | "BILL"; message: string } | null>(null);
  const [callSending, setCallSending] = useState<"WAITER" | "BILL" | null>(null);
  const [cancelFlow, setCancelFlow] = useState<CancelFlow | null>(null);
  const [cancelReasons, setCancelReasons] = useState<CancellationReasonView[]>([]);
  const [cancelFormTitle, setCancelFormTitle] = useState<string>("Por que você quer cancelar?");
  const [cancelSubmitting, setCancelSubmitting] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [selectedItem, setSelectedItem] = useState<MenuItemView | null>(null);
  const [modalQty, setModalQty] = useState(1);
  const [modalNotes, setModalNotes] = useState("");
  const [modalSelections, setModalSelections] = useState<Record<string, string[]>>({});
  const [addError, setAddError] = useState<string | null>(null);
  const [addingToCart, setAddingToCart] = useState(false);
  const trackedView = useRef(false);

  // "Ver em 3D" — sempre volta pra foto (padrão) a cada prato novo aberto,
  // nunca lembra a preferência de um prato pro outro: a foto é o caminho
  // confiável de sempre, o 3D é sempre uma escolha extra do cliente.
  const [show3d, setShow3d] = useState(false);
  const [model3dLoading, setModel3dLoading] = useState(false);
  const modelViewerRef = useRef<HTMLElement>(null);

  // Aprovação de sessão da mesa — LIVRE (ninguém aprovou ainda) / PENDENTE
  // (pediu acesso, esperando o funcionário aprovar pela planta) / ABERTA
  // (aprovada, cardápio libera normal pra todo mundo que escanear o mesmo
  // QR enquanto durar). "null" = ainda não checou com o servidor (evita
  // mostrar o cardápio de relance antes de saber se precisa da tela de
  // espera). Balcão (isStaffOrderTable) nunca passa por isso.
  const [sessionStatus, setSessionStatus] = useState<"LIVRE" | "PENDENTE" | "ABERTA" | null>(
    previewMode || isStaffOrderTable ? "ABERTA" : null
  );
  const [requestingAccess, setRequestingAccess] = useState(false);
  const sessionRequestIdRef = useRef(0);
  const sessionGateActive = !previewMode && !isStaffOrderTable && sessionStatus !== "ABERTA";

  async function loadSessionStatus() {
    const requestId = ++sessionRequestIdRef.current;
    const res = await fetch(`/api/tables/${tableCode}/session`, { cache: "no-store" });
    if (!res.ok) return;
    const data = await res.json();
    if (requestId !== sessionRequestIdRef.current) return; // resposta antiga, descarta
    setSessionStatus(data.sessionStatus);
  }

  useEffect(() => {
    if (previewMode || isStaffOrderTable) return;
    loadSessionStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Enquanto está PENDENTE (esperando o funcionário aprovar pela planta),
  // continua perguntando pro servidor — assim que aprovar, a tela de
  // espera libera sozinha pro cardápio, sem precisar recarregar a página.
  useEffect(() => {
    if (previewMode || isStaffOrderTable || sessionStatus !== "PENDENTE") return;
    const interval = setInterval(loadSessionStatus, 3000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionStatus, previewMode, isStaffOrderTable]);

  async function requestTableAccess() {
    if (requestingAccess) return;
    setRequestingAccess(true);
    try {
      const res = await fetch(`/api/tables/${tableCode}/session/request`, { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        setSessionStatus(data.sessionStatus);
      }
    } finally {
      setRequestingAccess(false);
    }
  }

  // Com algum card/popup maior aberto (prato, revisão do pedido, cancelar),
  // arrastar pra rolar DENTRO dele não pode rolar o cardápio por trás.
  // Importante: só `overflow:hidden` no body (sem mexer em position/top) —
  // a técnica de position:fixed+top-negativo trava o LAYOUT inteiro no
  // momento em que o card abre, e em alguns celulares isso impede o
  // próprio scroll INTERNO do card de funcionar (só "destrava" depois de
  // algum re-render, como selecionar um modificador). overflow:hidden
  // simples não tem esse efeito colateral.
  const overlayOpen = selectedItem !== null || cartStep !== "closed" || cancelFlow !== null;
  useEffect(() => {
    if (!overlayOpen || embedded) return;
    const original = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = original;
    };
  }, [overlayOpen, embedded]);

  useEffect(() => {
    if (previewMode || sessionGateActive) return;
    trackViewContent({ restaurant: restaurantSlug });
    if (!trackedView.current) {
      trackedView.current = true;
      const itemIds = categories.flatMap((c) => c.items.map((i) => i.id));
      if (itemIds.length > 0) {
        fetch("/api/menu-items/view", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ itemIds }),
        }).catch(() => null);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restaurantSlug, sessionGateActive]);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    categories.forEach((c) => c.items.forEach((i) => i.dietaryTags.forEach((tag) => set.add(tag))));
    return Array.from(set);
  }, [categories]);

  // Cada grupo de destaque já vem filtrado (do servidor) só com os que
  // estão no horário ativo agora — aqui só juntamos os pratos que apontam
  // pra cada um. O prato nunca sai da categoria de verdade dele; isso é só
  // uma segunda vitrine em cima do mesmo item (mesmo id, mesmo preço).
  const featuredShelves = useMemo(() => {
    const allItems = categories.flatMap((c) => c.items);
    return featuredGroups
      .map((group) => ({ group, items: allItems.filter((item) => item.featuredGroupId === group.id).slice(0, 8) }))
      .filter((shelf) => shelf.items.length > 0);
  }, [categories, featuredGroups]);

  // Grupos de destaque ATIVOS agora (featuredGroups já vem só com esses, do
  // servidor) — fora do horário do grupo dele, o prato perde o selo de
  // destaque na categoria normal, mesmo continuando com featuredGroupId
  // setado (só volta a mostrar o selo quando o horário do grupo reabrir).
  const activeFeaturedGroupIds = useMemo(() => new Set(featuredGroups.map((g) => g.id)), [featuredGroups]);

  const isFiltering = search.trim().length > 0 || selectedTags.length > 0;

  const filteredCategories = useMemo(() => {
    if (!isFiltering) return categories;
    const query = search.trim().toLowerCase();
    return categories
      .map((category) => ({
        ...category,
        items: category.items.filter((item) => {
          const matchesQuery =
            query.length === 0 ||
            item.name.toLowerCase().includes(query) ||
            (item.description ?? "").toLowerCase().includes(query) ||
            tr("MenuItem", item.id, "name", item.name).toLowerCase().includes(query);
          const matchesTags = selectedTags.every((tag) => item.dietaryTags.includes(tag));
          return matchesQuery && matchesTags;
        }),
      }))
      .filter((category) => category.items.length > 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categories, isFiltering, search, selectedTags, lang]);

  const cartTotalCents = useMemo(
    () => cartItems.reduce((sum, line) => sum + line.unitPriceCents * line.quantity, 0),
    [cartItems]
  );
  const cartCount = cartItems.reduce((sum, line) => sum + line.quantity, 0);

  // Enquanto uma mudança no carrinho está em andamento (adicionar, mudar
  // quantidade), o polling de 3 em 3s fica pausado — sem isso, uma resposta
  // do polling podia chegar com o carrinho ainda ANTIGO (antes da mudança
  // ser salva no servidor) e sobrescrever a quantidade certa na tela,
  // fazendo o número "voltar" sozinho por um instante.
  const cartMutatingRef = useRef(false);
  // Sequência da última chamada a loadOrders() disparada — com polling de
  // 5s mais chamadas manuais (após enviar/cancelar pedido), duas respostas
  // podem chegar fora de ordem (a mais lenta, com dado mais antigo, pousando
  // DEPOIS da mais recente) e sobrescrever o estado certo com um pedido já
  // entregue "ressuscitado". Só aplica a resposta se ainda for a última
  // chamada feita.
  const ordersRequestIdRef = useRef(0);

  async function loadCart(force = false) {
    if (previewMode || sessionGateActive || (cartMutatingRef.current && !force)) return;
    const res = await fetch(`/api/cart?tableCode=${tableCode}`, { cache: "no-store" });
    if (!res.ok) return;
    const data = await res.json();
    setCartItems(data.cart?.items ?? []);
  }

  useEffect(() => {
    if (previewMode || sessionGateActive) return;
    loadCart();
    const interval = setInterval(loadCart, 3000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewMode, sessionGateActive]);

  function openItem(item: MenuItemView) {
    setSelectedItem(item);
    setModalQty(1);
    setModalNotes("");
    setModalSelections({});
    setAddError(null);
    setShow3d(false);
    setModel3dLoading(false);
    // conta como visualização do prato específico (diferente do carregamento
    // geral do cardápio) — alimenta o dashboard de mais vistos
    if (!previewMode) {
      fetch("/api/menu-items/view", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemIds: [item.id] }),
      }).catch(() => null);
    }
  }

  // Só baixa a lib (~100KB+) na primeira vez que o cliente realmente clica
  // em "Ver em 3D" — restaurante sem nenhum prato em 3D, ou cliente que
  // nunca clica, nunca paga esse custo. Guarda contra registrar o custom
  // element duas vezes (o Fast Refresh do Next em dev reexecuta o import).
  async function toggle3d() {
    if (show3d) {
      setShow3d(false);
      return;
    }
    setModel3dLoading(true);
    if (!customElements.get("model-viewer")) {
      await import("@google/model-viewer");
    }
    setShow3d(true);
  }

  // O "load" do <model-viewer> não borbulha, então escuto direto no
  // elemento via ref (prop onLoad do React não é garantida pra um custom
  // element) — cobre o tempo de baixar/processar o próprio modelo (pode
  // demorar mais que o import da lib num arquivo grande em wifi ruim).
  useEffect(() => {
    if (!show3d) return;
    const el = modelViewerRef.current;
    if (!el) return;
    function onLoad() {
      setModel3dLoading(false);
    }
    el.addEventListener("load", onLoad);
    return () => el.removeEventListener("load", onLoad);
  }, [show3d]);

  function toggleOption(group: ModifierGroupView, optionId: string) {
    setModalSelections((prev) => {
      const current = prev[group.id] ?? [];
      if (group.allowMultiple) {
        const next = current.includes(optionId)
          ? current.filter((id) => id !== optionId)
          : [...current, optionId];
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
        if (option) {
          selectedModifiers.push({
            priceCentsSnapshot: option.priceCents,
            pricingModeSnapshot: group.pricingMode,
          });
        }
      }
    }
    return computeUnitPriceCents(selectedItem.finalPriceCents, selectedModifiers);
  }, [selectedItem, modalSelections]);

  const missingRequiredGroup = useMemo(() => {
    if (!selectedItem) return null;
    return (
      selectedItem.modifierGroups.find(
        (g) => g.isRequired && (modalSelections[g.id] ?? []).length === 0
      ) ?? null
    );
  }, [selectedItem, modalSelections]);

  async function confirmAddFromModal() {
    if (!selectedItem) return;
    // Clique duplo (comum no celular quando a resposta demora) não pode
    // mandar o pedido duas vezes — o botão já fica desabilitado visualmente,
    // isso aqui é a segunda trava, caso o clique passe antes do re-render.
    if (addingToCart) return;
    if (missingRequiredGroup) {
      setAddError(`${t(lang, "choose_option_error")} "${tr("ModifierGroup", missingRequiredGroup.id, "name", missingRequiredGroup.name)}"`);
      return;
    }
    if (previewMode) {
      setAddError("Isso é só uma pré-visualização — nada é adicionado de verdade.");
      return;
    }
    const modifierOptionIds = Object.values(modalSelections).flat();
    setAddError(null);
    setAddingToCart(true);
    cartMutatingRef.current = true;
    try {
      const res = await fetch("/api/cart/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tableCode,
          menuItemId: selectedItem.id,
          quantity: modalQty,
          notes: modalNotes.trim() || undefined,
          modifierOptionIds,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        setAddError(data?.error ?? "Não foi possível adicionar esse item.");
        return;
      }
      trackAddToCart({
        item_id: selectedItem.id,
        item_name: selectedItem.name,
        value: modalUnitPriceCents / 100,
      });
      setSelectedItem(null);
      await loadCart(true);
    } finally {
      setAddingToCart(false);
      cartMutatingRef.current = false;
    }
  }

  // Removeu o último item enquanto revisava o pedido — não faz sentido
  // continuar numa etapa de revisão/confirmação de um carrinho vazio.
  useEffect(() => {
    if (cartItems.length === 0 && cartStep !== "closed") setCartStep("closed");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cartItems.length]);

  async function changeQuantity(cartItemId: string, newQuantity: number) {
    cartMutatingRef.current = true;
    setCartItems((prev) =>
      newQuantity <= 0
        ? prev.filter((l) => l.id !== cartItemId)
        : prev.map((l) => (l.id === cartItemId ? { ...l, quantity: newQuantity } : l))
    );
    try {
      await fetch(`/api/cart/items/${cartItemId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quantity: newQuantity }),
      });
      await loadCart(true);
    } finally {
      cartMutatingRef.current = false;
    }
  }

  async function submitOrder() {
    if (cartItems.length === 0) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/cart/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tableCode }),
      });
      if (!res.ok) throw new Error("Falha ao enviar pedido");
      trackOrderPlaced({ value: cartTotalCents / 100, currency: "EUR" });
      setConfirmation("Pedido enviado! Acompanhe em \"Meus pedidos\".");
      setCartItems([]);
      setCartStep("closed");
      setTab("pedidos");
      await loadOrders();
    } catch {
      setConfirmation("Não foi possível enviar o pedido. Tente novamente.");
      setCartStep("review");
    } finally {
      setSubmitting(false);
    }
  }

  async function callStaff(type: "WAITER" | "BILL") {
    if (previewMode || callSending) return;
    setCallSending(type);
    try {
      const res = await fetch(`/api/tables/${tableCode}/call`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type }),
      });
      if (res.ok) {
        setCallSent({ type, message: t(lang, type === "WAITER" ? "call_waiter_sent" : "request_bill_sent") });
        setTimeout(() => setCallSent(null), 5000);
      }
    } finally {
      setCallSending(null);
    }
  }

  async function loadOrders() {
    if (previewMode) return;
    // activeOnly=true — só RECEIVED/PREPARING/READY. Assim que o ambiente
    // marca como entregue (ou cancela), o pedido some da visão do cliente
    // automaticamente, como se ele nunca tivesse pedido ali — essencial
    // numa mesa com rotação: o mesmo QR code é usado por clientes
    // diferentes ao longo do dia, e um cliente novo nunca pode ver (nem
    // ser bloqueado por) o pedido de quem já saiu. O dono sempre vê o
    // histórico completo da mesa em Pedidos, que não usa esse filtro.
    const requestId = ++ordersRequestIdRef.current;
    const res = await fetch(
      `/api/orders?restaurantId=${restaurantId}&tableCode=${tableCode}&activeOnly=true`,
      { cache: "no-store" }
    );
    if (!res.ok) return;
    const data = await res.json();
    if (requestId !== ordersRequestIdRef.current) return; // resposta antiga, descarta
    setOrders(data.orders);
  }

  useEffect(() => {
    if (previewMode || tab !== "pedidos") return;
    loadOrders();
    const interval = setInterval(loadOrders, 5000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  // Pergunta + motivos do formulário de cancelamento (configurados pelo
  // dono) — carrega uma vez, só quando o cliente abre "Meus pedidos".
  useEffect(() => {
    if (previewMode || tab !== "pedidos") return;
    fetch(`/api/cancellation-reasons?restaurantId=${restaurantId}`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) return;
        setCancelFormTitle(data.title);
        setCancelReasons(data.reasons);
      })
      .catch(() => null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  function openCancelFlow(orderId: string) {
    setCancelError(null);
    setCancelFlow({ orderId, step: "reason", scope: null, selectedReasonIds: [], note: "", selectedItemIds: [] });
  }

  function toggleCancelReason(reasonId: string) {
    setCancelFlow((prev) =>
      prev
        ? {
            ...prev,
            selectedReasonIds: prev.selectedReasonIds.includes(reasonId)
              ? prev.selectedReasonIds.filter((id) => id !== reasonId)
              : [...prev.selectedReasonIds, reasonId],
          }
        : prev
    );
  }

  function toggleCancelItem(itemId: string) {
    setCancelFlow((prev) =>
      prev
        ? {
            ...prev,
            selectedItemIds: prev.selectedItemIds.includes(itemId)
              ? prev.selectedItemIds.filter((id) => id !== itemId)
              : [...prev.selectedItemIds, itemId],
          }
        : prev
    );
  }

  async function confirmCancel() {
    if (!cancelFlow) return;
    setCancelSubmitting(true);
    setCancelError(null);
    const reasonLabels = cancelReasons
      .filter((r) => cancelFlow.selectedReasonIds.includes(r.id))
      .map((r) => r.label);
    try {
      const res =
        cancelFlow.scope === "ORDER"
          ? await fetch(`/api/orders/${cancelFlow.orderId}/cancel`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ reasonLabels, note: cancelFlow.note, cancelledBy: "CUSTOMER" }),
            })
          : await fetch(`/api/orders/${cancelFlow.orderId}/cancel-items`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                itemIds: cancelFlow.selectedItemIds,
                reasonLabels,
                note: cancelFlow.note,
                cancelledBy: "CUSTOMER",
              }),
            });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        setCancelError(data?.error ?? "Não foi possível cancelar. Tente novamente.");
        return;
      }
      setCancelFlow(null);
      await loadOrders();
    } finally {
      setCancelSubmitting(false);
    }
  }

  // Categoria e grupo de destaque trocam de hora sozinhos (ex.: almoço vira
  // jantar) sem o cliente recarregar a página — mesmo esquema de polling dos
  // pedidos na cozinha/balcão. Só muda a ORDEM/visibilidade; nunca mexe no
  // carrinho nem no que já foi enviado, então nunca atrapalha um pedido em
  // andamento (o envio sempre valida o prato pelo id dele, não pela categoria).
  useEffect(() => {
    if (previewMode || tab !== "menu") return;
    let cancelled = false;

    async function loadSchedule() {
      const res = await fetch(`/api/menu/schedule?restaurantId=${restaurantId}`, { cache: "no-store" });
      if (!res.ok || cancelled) return;
      const data: { categoryOrder: { id: string; isActiveNow: boolean }[]; featuredGroups: FeaturedGroupView[] } =
        await res.json();

      setFeaturedGroups(data.featuredGroups);
      setCategories((prev) => {
        const info = new Map(data.categoryOrder.map((c, index) => [c.id, { isActiveNow: c.isActiveNow, index }]));
        return [...prev]
          .map((c) => ({ ...c, isActiveNow: info.get(c.id)?.isActiveNow ?? c.isActiveNow }))
          .sort((a, b) => (info.get(a.id)?.index ?? 0) - (info.get(b.id)?.index ?? 0));
      });
    }

    const interval = setInterval(loadSchedule, 5000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  function scrollToCategory(id: string) {
    setActiveCategory(id);
    document.getElementById(`cat-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function toggleTag(tag: string) {
    setSelectedTags((prev) => (prev.includes(tag) ? prev.filter((x) => x !== tag) : [...prev, tag]));
  }

  const statusLabel: Record<string, string> = {
    RECEIVED: t(lang, "status_received"),
    PREPARING: t(lang, "status_preparing"),
    READY: t(lang, "status_ready"),
    DELIVERED: t(lang, "status_delivered"),
    CANCELLED: t(lang, "status_cancelled"),
    PENDING_CONFIRMATION: t(lang, "status_pending_confirmation"),
  };

  function ItemCard({ item }: { item: MenuItemView }) {
    const badge = (item.featuredGroupId !== null && activeFeaturedGroupIds.has(item.featuredGroupId)) || item.promotionTitle;
    const badgeLabel = item.promotionTitle
      ? tr("Promotion", item.promotionId ?? "", "title", item.promotionTitle)
      : t(lang, "badge_bestseller");
    const badgeColor = item.promotionTitle ? item.promotionBadgeColor ?? accentColor : accentColor;
    const name = tr("MenuItem", item.id, "name", item.name);
    const description = item.description ? tr("MenuItem", item.id, "description", item.description) : null;

    if (cardStyle === "overlay") {
      return (
        <button
          onClick={() => openItem(item)}
          className="relative block aspect-[3/4] w-full overflow-hidden rounded-2xl text-left shadow-sm transition active:scale-[0.98]"
        >
          {item.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={item.imageUrl} alt={name} className="absolute inset-0 h-full w-full object-cover" />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center bg-neutral-200 text-3xl text-neutral-400">
              🍽️
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
          {badge && (
            <span
              className="absolute left-2 top-2 rounded-full px-2 py-0.5 text-[11px] font-semibold text-white shadow"
              style={{ backgroundColor: badgeColor }}
            >
              {badgeLabel}
            </span>
          )}
          <div className="absolute inset-x-0 bottom-0 flex flex-col gap-0.5 p-3 text-white">
            {item.tags.length > 0 && <TagBadges tags={item.tags} tr={tr} color={tagTextColor} />}
            <p className={`line-clamp-1 text-sm font-semibold drop-shadow ${productFont}`}>{name}</p>
            <div className="flex items-baseline gap-1.5">
              <span className="text-sm font-semibold drop-shadow">{formatCents(item.finalPriceCents)}</span>
              {item.finalPriceCents !== item.priceCents && (
                <span className="text-xs text-white/70 line-through">{formatCents(item.priceCents)}</span>
              )}
            </div>
          </div>
        </button>
      );
    }

    if (cardStyle === "lista") {
      return (
        <button
          onClick={() => openItem(item)}
          className="grid w-full grid-cols-[minmax(0,1fr)_72px] items-center gap-4 border-b py-4 text-left last:border-b-0"
          style={{ borderColor: "rgba(0,0,0,0.1)" }}
        >
          <div className="min-w-0">
            <div className="flex items-baseline gap-2">
              <span className={`font-semibold ${productFont}`} style={{ color: productTitleColorOnPage }}>
                {name}
              </span>
              <span className="h-0 flex-1 border-b border-dotted" style={{ borderColor: `${accentColor}99` }} />
              <span className="shrink-0 whitespace-nowrap font-semibold" style={{ color: accentColor }}>
                {item.finalPriceCents !== item.priceCents && (
                  <span className="mr-1 text-xs font-normal text-neutral-400 line-through">
                    {formatCents(item.priceCents)}
                  </span>
                )}
                {formatCents(item.finalPriceCents)}
              </span>
            </div>
            {description && (
              <p
                className={`mt-1 line-clamp-2 text-sm font-light ${descriptionFont}`}
                style={{ color: descriptionColorOnPage }}
              >
                {description}
              </p>
            )}
            {(badge || item.tags.length > 0) && (
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                {badge && (
                  <span
                    className="rounded-full px-2 py-0.5 text-[11px] font-semibold text-white"
                    style={{ backgroundColor: badgeColor }}
                  >
                    {badgeLabel}
                  </span>
                )}
                {item.tags.length > 0 && <TagBadges tags={item.tags} tr={tr} color={tagTextColor} />}
              </div>
            )}
          </div>
          <div className="h-[72px] w-[72px] shrink-0 overflow-hidden rounded-full border bg-neutral-100">
            {item.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={item.imageUrl} alt={name} className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-xl text-neutral-300">🍽️</div>
            )}
          </div>
        </button>
      );
    }

    return (
      <button
        onClick={() => openItem(item)}
        className="flex flex-col overflow-hidden rounded-2xl border bg-white text-left shadow-sm transition active:scale-[0.98]"
      >
        <div className="relative aspect-square w-full bg-neutral-100">
          {item.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={item.imageUrl} alt={name} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-3xl text-neutral-300">
              🍽️
            </div>
          )}
          {badge && (
            <span
              className="absolute left-2 top-2 rounded-full px-2 py-0.5 text-[11px] font-semibold text-white shadow"
              style={{ backgroundColor: badgeColor }}
            >
              {badgeLabel}
            </span>
          )}
        </div>
        <div className="flex flex-1 flex-col gap-1 p-3">
          {item.tags.length > 0 && <TagBadges tags={item.tags} tr={tr} color={tagTextColor} />}
          <p className={`line-clamp-1 text-sm font-medium ${productFont}`} style={{ color: productTitleColorOnCard }}>
            {name}
          </p>
          {description && (
            <p className={`line-clamp-2 text-xs ${descriptionFont}`} style={{ color: descriptionColorOnCard }}>
              {description}
            </p>
          )}
          <div className="mt-auto flex items-baseline gap-1.5 pt-1">
            <span className="font-semibold" style={{ color: accentColor }}>
              {formatCents(item.finalPriceCents)}
            </span>
            {item.finalPriceCents !== item.priceCents && (
              <span className="text-xs text-neutral-400 line-through">
                {formatCents(item.priceCents)}
              </span>
            )}
          </div>
        </div>
      </button>
    );
  }

  // Mesa ainda não liberada pro cliente — pede acesso e espera um
  // funcionário aprovar (pela planta de mesas), em vez de mostrar o
  // cardápio direto. "null" = ainda nem checou com o servidor.
  if (sessionGateActive) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
        {logoUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logoUrl} alt={restaurantName} className="h-16 w-16 rounded-full object-cover" />
        )}
        <h1 className="text-lg font-semibold text-neutral-900">{restaurantName}</h1>
        {sessionStatus === "PENDENTE" ? (
          <>
            <p className="max-w-xs text-sm text-neutral-500">
              Aguardando o restaurante liberar sua mesa... Normalmente demora só alguns segundos.
            </p>
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-neutral-300 border-t-neutral-900" />
          </>
        ) : sessionStatus === "LIVRE" ? (
          <>
            <p className="max-w-xs text-sm text-neutral-500">Toque pra começar a pedir nessa mesa.</p>
            <button
              onClick={requestTableAccess}
              disabled={requestingAccess}
              className="rounded-xl px-6 py-3 font-semibold text-white disabled:opacity-60"
              style={{ backgroundColor: accentColor }}
            >
              {requestingAccess ? "Só um instante..." : "Toque pra começar"}
            </button>
          </>
        ) : (
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-neutral-300 border-t-neutral-900" />
        )}
      </div>
    );
  }

  const translatedBannerText = theme?.bannerText ? tr("MenuTheme", theme.id, "bannerText", theme.bannerText) : null;

  return (
    <div className={`relative ${embedded ? "min-h-full pb-4" : "min-h-screen pb-28"}`}>
      {/* Fundo único, fixo atrás de tudo (cor/degradê/imagem) — nunca é
          repintado por barra nenhuma, então não existe "costura" possível:
          onde quer que o conteúdo role, é sempre o mesmo fundo contínuo por
          trás. embedded precisa do truque de transform no PhoneMockup pra
          "fixed" ficar preso à moldura do celular em vez da janela inteira. */}
      <div className="pointer-events-none fixed inset-0 z-0" style={pageBackground} />
      <div className="relative z-[1]">
        {theme && <ThemeDecorations decoration={theme.decoration} />}

      {previewMode && (
        <div className="sticky top-0 z-30 bg-neutral-900 px-4 py-1.5 text-center text-xs font-medium text-white">
          Pré-visualização — nada aqui é salvo ou enviado de verdade
        </div>
      )}

      <LanguageSwitcher lang={lang} available={availableLanguages} onChange={changeLang} />

      {theme?.layoutKey ? (
        (() => {
          const Hero = theme.layoutKey === "luxo" ? HeroLuxo : theme.layoutKey === "classico" ? HeroClassico : HeroEstiloso;
          return (
            <Hero
              restaurantName={restaurantName}
              logoUrl={logoUrl ?? null}
              accentColor={accentColor}
              secondaryColor={theme.secondaryColor}
              titleFont={categoryFont}
              bannerType={theme.bannerType}
              bannerText={translatedBannerText}
              bannerRibbonText={theme.bannerRibbonText}
              bannerImageUrls={theme.bannerImageUrls}
              bannerBackgroundColor={theme.bannerBackgroundColor}
              seeMenuLabel={t(lang, "hero_see_menu")}
              onSeeMenu={() => document.getElementById("menu-start")?.scrollIntoView({ behavior: "smooth" })}
              categoryNames={categories.map((c) => tr("MenuCategory", c.id, "name", c.name))}
              marqueeText={theme.marqueeText}
              address={address}
              openingHoursText={openingHoursText}
            />
          );
        })()
      ) : theme ? (
        <ThemeBanner
          banner={{
            bannerType: theme.bannerType,
            bannerText: translatedBannerText,
            bannerImageUrls: theme.bannerImageUrls,
            primaryColor: accentColor,
            logoUrl: logoUrl ?? null,
            headingFontClassName: categoryFont,
          }}
          restaurantName={restaurantName}
        />
      ) : (
        <header className="relative px-4 py-5 text-white" style={{ backgroundColor: accentColor }}>
          <h1 className="text-xl font-semibold">{restaurantName}</h1>
          <p className="text-sm opacity-80">Mesa: {tableCode}</p>
        </header>
      )}

      <nav
        id="menu-start"
        className={`sticky top-0 z-20 flex gap-2 p-2 ${theme ? "" : "border-b"}`}
        style={stickyChromeStyle}
      >
        {/* Pílula preenchida (fundo = cor principal, texto calculado pra
            sempre contrastar com ELA MESMA) em vez de texto colorido sobre
            o fundo da página — não importa a combinação de cores do tema,
            nunca fica ilegível, porque o contraste nunca depende do fundo
            de fora, só do próprio preenchimento. */}
        <button
          className="flex-1 rounded-lg py-2.5 text-sm font-medium transition-colors"
          style={
            tab === "menu"
              ? { backgroundColor: accentColor, color: readableTextColor(accentColor) }
              : { color: filterTextColor }
          }
          onClick={() => setTab("menu")}
        >
          {t(lang, "tab_menu")}
        </button>
        <button
          className="flex-1 rounded-lg py-2.5 text-sm font-medium transition-colors"
          style={
            tab === "pedidos"
              ? { backgroundColor: accentColor, color: readableTextColor(accentColor) }
              : { color: filterTextColor }
          }
          onClick={() => setTab("pedidos")}
        >
          {t(lang, "tab_orders")}
        </button>
      </nav>

      {tab === "menu" && (
        <>
          <div className={theme ? "space-y-2 p-4" : "space-y-2 border-b p-4"}>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t(lang, "search_placeholder")}
              // text-base (16px), não text-sm: abaixo de 16px o iOS dá zoom
              // automático ao focar o campo — e às vezes não volta sozinho
              className="w-full rounded-full border px-4 py-2 text-base"
            />
            {allTags.length > 0 && (
              <div className="flex gap-2 overflow-x-auto">
                {allTags.map((tag) => (
                  <button
                    key={tag}
                    onClick={() => toggleTag(tag)}
                    className="shrink-0 rounded-full border px-3 py-1 text-xs font-medium capitalize"
                    style={
                      selectedTags.includes(tag)
                        ? { backgroundColor: accentColor, borderColor: accentColor, color: "white" }
                        : { borderColor: `${filterTextColor}4d`, color: filterTextColor }
                    }
                  >
                    {tr("DietaryTag", tag, "label", tag)}
                  </button>
                ))}
              </div>
            )}
          </div>

          {!isFiltering &&
            featuredShelves.map(({ group, items }) => {
              const shelfTitle = tr("FeaturedGroup", group.id, "name", group.name);
              const shelfDescription = group.description
                ? tr("FeaturedGroup", group.id, "description", group.description)
                : null;
              return (
                <div key={group.id} className={theme ? "p-4" : "border-b p-4"}>
                  <div className={sectionIsCentered ? "grid justify-items-center gap-1 text-center" : undefined}>
                    <h2 className={sectionHeadingClassName()} style={sectionHeadingStyle()}>
                      {shelfTitle}
                    </h2>
                    {shelfDescription && (
                      <p
                        className={`mb-3 text-xs ${sectionIsCentered ? "italic" : ""}`}
                        style={{ color: descriptionColorOnPage }}
                      >
                        {shelfDescription}
                      </p>
                    )}
                  </div>
                  <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
                    {items.map((item) => (
                      <div key={item.id} className="w-40 shrink-0">
                        <ItemCard item={item} />
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}

          {!isFiltering && (
            <div className={`flex gap-2 overflow-x-auto px-4 py-2 ${theme ? "" : "border-b"}`}>
              {categories.map((category) => (
                <button
                  key={category.id}
                  onClick={() => scrollToCategory(category.id)}
                  className={categoryChipClassName()}
                  style={categoryChipStyle(activeCategory === category.id)}
                >
                  {tr("MenuCategory", category.id, "name", category.name)}
                  {category.isActiveNow && (
                    <span
                      className="ml-1.5 text-[10px] font-semibold"
                      style={{
                        color:
                          activeCategory === category.id ? (layoutKey === "luxo" ? accentColor : "white") : accentColor,
                      }}
                    >
                      • agora
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}

          <main className="space-y-8 p-4">
            {filteredCategories.map((category) => (
              <section key={category.id} id={`cat-${category.id}`} className="scroll-mt-28">
                <div className={sectionIsCentered ? "grid justify-items-center gap-1 text-center" : "flex items-center gap-3"}>
                  <h2 className={`mb-1 ${sectionHeadingClassName()}`} style={sectionHeadingStyle()}>
                    {tr("MenuCategory", category.id, "name", category.name)}
                  </h2>
                  {layoutKey === "estiloso" && <span className="mb-1 h-[2px] flex-1" style={{ backgroundColor: "#e5e5e5" }} />}
                  {layoutKey === "luxo" && (
                    <span
                      className="mb-1 h-px w-28"
                      style={{ background: `linear-gradient(90deg, transparent, ${accentColor}, transparent)` }}
                    />
                  )}
                </div>
                {category.description && (
                  <p
                    className={`mb-3 text-xs ${sectionIsCentered ? "italic" : ""}`}
                    style={{ color: descriptionColorOnPage }}
                  >
                    {tr("MenuCategory", category.id, "description", category.description)}
                  </p>
                )}
                <div
                  className={`mt-3 grid gap-3 ${
                    embedded || cardStyle === "lista" ? "grid-cols-1" : "grid-cols-2 sm:grid-cols-3"
                  }`}
                >
                  {category.items.map((item) => (
                    <ItemCard key={item.id} item={item} />
                  ))}
                </div>
              </section>
            ))}

            {isFiltering && filteredCategories.length === 0 && (
              <p className="text-center text-sm text-neutral-500">{t(lang, "no_results")}</p>
            )}

            {googleReviewUrl && (
              <a
                href={`/r/${restaurantSlug}/avaliar`}
                className="block rounded-xl border border-dashed p-4 text-center text-sm text-neutral-600"
              >
                {t(lang, "review_cta")}
              </a>
            )}
          </main>
        </>
      )}

      {tab === "pedidos" && (
        <main className="space-y-3 p-4">
          {!previewMode && (
            <div className="flex gap-2">
              <button
                onClick={() => callStaff("WAITER")}
                disabled={callSending !== null}
                className="flex-1 rounded-xl border py-2.5 text-sm font-medium text-neutral-700 disabled:opacity-60"
              >
                🔔 {t(lang, "call_waiter")}
              </button>
              <button
                onClick={() => callStaff("BILL")}
                disabled={callSending !== null}
                className="flex-1 rounded-xl border py-2.5 text-sm font-medium text-neutral-700 disabled:opacity-60"
              >
                🧾 {t(lang, "request_bill")}
              </button>
            </div>
          )}
          {callSent && (
            <p className="rounded-lg bg-green-50 p-2.5 text-center text-sm text-green-700">{callSent.message}</p>
          )}
          {orders.length === 0 && <p className="text-center text-sm text-neutral-500">{t(lang, "no_orders_yet")}</p>}
          {orders.map((order) => (
            <div key={order.id} className="rounded-xl border bg-white p-4">
              <div className="flex items-center justify-between">
                <span className="font-medium">
                  {t(lang, "order_number_prefix")}
                  {order.id.slice(-5).toUpperCase()}
                </span>
                <span
                  className="rounded-full px-2 py-1 text-xs font-medium text-white"
                  style={{ backgroundColor: accentColor }}
                >
                  {statusLabel[order.status] ?? order.status}
                </span>
              </div>
              <ul className="mt-2 text-sm text-neutral-600">
                {order.items.map((item) => (
                  <li key={item.id} className={item.status === "CANCELLED" ? "text-neutral-400 line-through" : undefined}>
                    {item.quantity}x {item.nameSnapshot}
                    {item.status === "CANCELLED" && " (cancelado)"}
                  </li>
                ))}
              </ul>
              <div className="mt-2 flex items-center justify-between">
                {order.status === "RECEIVED" || order.status === "PENDING_CONFIRMATION" ? (
                  <button onClick={() => openCancelFlow(order.id)} className="text-xs font-medium text-red-600">
                    Cancelar
                  </button>
                ) : (
                  <span />
                )}
                <p className="text-right text-sm font-semibold">{formatCents(order.totalCents)}</p>
              </div>
            </div>
          ))}
        </main>
      )}

      {cancelFlow &&
        (() => {
          const order = orders.find((o) => o.id === cancelFlow.orderId);
          if (!order) return null;
          const activeItems = order.items.filter((i) => i.status !== "CANCELLED");
          return (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
              onClick={() => setCancelFlow(null)}
            >
              <div className="w-full max-w-sm rounded-2xl bg-white p-5" onClick={(e) => e.stopPropagation()}>
                {cancelFlow.step === "reason" && (
                  <>
                    <p className="mb-3 text-center font-semibold text-neutral-900">{cancelFormTitle}</p>
                    <div className="space-y-2">
                      {cancelReasons.map((r) => (
                        <label key={r.id} className="flex items-center gap-2 text-sm text-neutral-700">
                          <input
                            type="checkbox"
                            checked={cancelFlow.selectedReasonIds.includes(r.id)}
                            onChange={() => toggleCancelReason(r.id)}
                          />
                          {r.label}
                        </label>
                      ))}
                    </div>
                    <textarea
                      value={cancelFlow.note}
                      onChange={(e) => setCancelFlow((prev) => (prev ? { ...prev, note: e.target.value } : prev))}
                      placeholder="Outro motivo (opcional)"
                      rows={2}
                      className="mt-3 w-full rounded-lg border px-3 py-2 text-base"
                    />
                    <button
                      onClick={() => setCancelFlow((prev) => (prev ? { ...prev, step: "scope" } : prev))}
                      className="mt-4 w-full rounded-lg py-2.5 text-sm font-semibold text-white"
                      style={{ backgroundColor: accentColor }}
                    >
                      Confirmar
                    </button>
                    <button
                      onClick={() => setCancelFlow(null)}
                      className="mt-2 w-full rounded-lg border py-2.5 text-sm font-medium text-neutral-700"
                    >
                      {t(lang, "cart_back")}
                    </button>
                  </>
                )}

                {cancelFlow.step === "scope" && (
                  <>
                    <p className="mb-4 text-center font-semibold text-neutral-900">O que você quer cancelar?</p>
                    <div className="space-y-2">
                      <button
                        onClick={() =>
                          setCancelFlow((prev) => (prev ? { ...prev, scope: "ORDER", step: "confirm" } : prev))
                        }
                        className="w-full rounded-lg border py-2.5 text-sm font-medium text-neutral-700"
                      >
                        Cancelar pedido inteiro
                      </button>
                      <button
                        onClick={() =>
                          setCancelFlow((prev) => (prev ? { ...prev, scope: "ITEM", step: "items" } : prev))
                        }
                        className="w-full rounded-lg border py-2.5 text-sm font-medium text-neutral-700"
                      >
                        Cancelar um prato específico
                      </button>
                    </div>
                    <button
                      onClick={() => setCancelFlow((prev) => (prev ? { ...prev, step: "reason" } : prev))}
                      className="mt-4 w-full text-xs text-neutral-500"
                    >
                      ← {t(lang, "cart_back")}
                    </button>
                  </>
                )}

                {cancelFlow.step === "items" && (
                  <>
                    <p className="mb-3 text-center font-semibold text-neutral-900">Quais pratos?</p>
                    <div className="space-y-2">
                      {activeItems.map((item) => (
                        <label key={item.id} className="flex items-center gap-2 text-sm text-neutral-700">
                          <input
                            type="checkbox"
                            checked={cancelFlow.selectedItemIds.includes(item.id)}
                            onChange={() => toggleCancelItem(item.id)}
                          />
                          {item.quantity}x {item.nameSnapshot}
                        </label>
                      ))}
                    </div>
                    <button
                      onClick={() => setCancelFlow((prev) => (prev ? { ...prev, step: "confirm" } : prev))}
                      disabled={cancelFlow.selectedItemIds.length === 0}
                      className="mt-4 w-full rounded-lg py-2.5 text-sm font-semibold text-white disabled:opacity-60"
                      style={{ backgroundColor: accentColor }}
                    >
                      Cancelar
                    </button>
                    <button
                      onClick={() => setCancelFlow((prev) => (prev ? { ...prev, step: "scope" } : prev))}
                      className="mt-2 w-full text-xs text-neutral-500"
                    >
                      ← {t(lang, "cart_back")}
                    </button>
                  </>
                )}

                {cancelFlow.step === "confirm" && (
                  <>
                    <p className="mb-2 text-center font-semibold text-neutral-900">Tem certeza que quer cancelar?</p>
                    <p className="mb-4 text-center text-sm text-neutral-600">Essa ação não pode ser desfeita.</p>
                    {cancelError && <p className="mb-3 text-center text-sm text-red-600">{cancelError}</p>}
                    <div className="flex gap-2">
                      <button
                        onClick={() => setCancelFlow(null)}
                        className="flex-1 rounded-lg border py-2.5 text-sm font-medium text-neutral-700"
                      >
                        Não
                      </button>
                      <button
                        onClick={confirmCancel}
                        disabled={cancelSubmitting}
                        className="flex-1 rounded-lg bg-red-600 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
                      >
                        {cancelSubmitting ? t(lang, "sending") : "Sim, cancelar"}
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          );
        })()}

      {tab === "menu" && cartCount > 0 && !previewMode && cartStep === "closed" && (
        <div className={`${embedded ? "absolute" : "fixed"} inset-x-0 bottom-0 border-t bg-white p-4 shadow-lg`}>
          <p className="mb-2 text-center text-xs text-neutral-400">{t(lang, "cart_visible_note")}</p>
          <button
            onClick={() => setCartStep("review")}
            className="w-full rounded-xl py-3 font-semibold text-white"
            style={{ backgroundColor: accentColor }}
          >
            {t(lang, "cart_review_cta")} · {cartCount}{" "}
            {cartCount === 1 ? t(lang, "cart_item_singular") : t(lang, "cart_item_plural")} · {formatCents(cartTotalCents)}
          </button>
        </div>
      )}

      {cartStep !== "closed" && !previewMode && (
        <div
          className={`${embedded ? "absolute" : "fixed"} inset-0 z-40 flex flex-col justify-end overscroll-contain bg-black/50`}
          onClick={() => setCartStep("closed")}
        >
          <div
            className={`menu-modal-pop flex max-h-[85%] flex-col overflow-hidden rounded-t-2xl bg-white ${
              embedded ? "" : "sm:mx-auto sm:max-h-[85vh] sm:w-full sm:max-w-md sm:rounded-2xl"
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b p-4">
              <button onClick={() => setCartStep("closed")} className="text-sm text-neutral-500">
                ← {t(lang, "cart_back")}
              </button>
              <p className="font-semibold text-neutral-900">{t(lang, "cart_review_title")}</p>
              <span className="w-10" />
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain p-4">
              {cartItems.map((line) => (
                <div key={line.id} className="flex items-start justify-between gap-3 border-b py-3 last:border-b-0">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-neutral-900">{line.menuItem.name}</p>
                    {line.modifiers.length > 0 && (
                      <p className="text-xs text-neutral-500">
                        {line.modifiers.map((m) => m.nameSnapshot).join(", ")}
                      </p>
                    )}
                    {line.notes && <p className="text-xs italic text-neutral-400">&ldquo;{line.notes}&rdquo;</p>}
                    <p className="mt-1 text-sm font-semibold" style={{ color: accentColor }}>
                      {formatCents(line.unitPriceCents * line.quantity)}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-2">
                    <div className="flex items-center gap-1 rounded-full border">
                      <button
                        onClick={() => changeQuantity(line.id, line.quantity - 1)}
                        className="flex h-7 w-7 items-center justify-center text-neutral-600"
                      >
                        −
                      </button>
                      <span className="w-5 text-center text-sm font-medium">{line.quantity}</span>
                      <button
                        onClick={() => changeQuantity(line.id, line.quantity + 1)}
                        className="flex h-7 w-7 items-center justify-center text-neutral-600"
                      >
                        +
                      </button>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <button
                        onClick={() => changeQuantity(line.id, 0)}
                        aria-label={t(lang, "cart_remove_item")}
                        title={t(lang, "cart_remove_item")}
                        className="text-red-600"
                      >
                        🗑️
                      </button>
                      <button
                        onClick={() => changeQuantity(line.id, line.quantity + 1)}
                        aria-label={t(lang, "cart_duplicate_item")}
                        title={t(lang, "cart_duplicate_item")}
                        className="text-neutral-500"
                      >
                        ⧉
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t p-4">
              {confirmation && <p className="mb-2 text-center text-sm text-red-600">{confirmation}</p>}
              <p className="mb-3 rounded-lg bg-amber-50 p-3 text-xs text-amber-800">{t(lang, "cart_table_note")}</p>
              <button
                onClick={() => setCartStep("confirmSubmit")}
                disabled={cartItems.length === 0}
                className="w-full rounded-xl py-3 font-semibold text-white disabled:opacity-60"
                style={{ backgroundColor: accentColor }}
              >
                {t(lang, "send_order")} · {formatCents(cartTotalCents)}
              </button>
            </div>
          </div>

          {cartStep === "confirmSubmit" && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
              onClick={() => setCartStep("review")}
            >
              <div className="w-full max-w-sm rounded-2xl bg-white p-5" onClick={(e) => e.stopPropagation()}>
                <p className="mb-2 text-center font-semibold text-neutral-900">{t(lang, "submit_confirm_title")}</p>
                <p className="mb-4 text-center text-sm text-neutral-600">{t(lang, "cart_table_note")}</p>
                <div className="flex gap-2">
                  <button
                    onClick={() => setCartStep("review")}
                    className="flex-1 rounded-lg border py-2.5 text-sm font-medium text-neutral-700"
                  >
                    {t(lang, "submit_confirm_cancel")}
                  </button>
                  <button
                    onClick={submitOrder}
                    disabled={submitting}
                    className="flex-1 rounded-lg py-2.5 text-sm font-semibold text-white disabled:opacity-60"
                    style={{ backgroundColor: accentColor }}
                  >
                    {submitting ? t(lang, "sending") : t(lang, "submit_confirm_confirm")}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {selectedItem && (
        <div
          className={`${embedded ? "absolute" : "fixed"} inset-0 z-30 flex items-end justify-center overscroll-contain bg-black/50 sm:items-center`}
          onClick={() => setSelectedItem(null)}
        >
          <div
            className={`menu-modal-pop ${embedded ? "max-h-[90%]" : "max-h-[90vh]"} w-full max-w-md overflow-y-auto overscroll-contain rounded-t-2xl bg-white sm:rounded-2xl`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative aspect-video w-full bg-neutral-100">
              {show3d ? (
                <>
                  <model-viewer
                    ref={modelViewerRef as React.RefObject<HTMLElement>}
                    src={selectedItem.modelGlbUrl ?? undefined}
                    ios-src={selectedItem.modelUsdzUrl}
                    camera-controls
                    ar
                    style={{ width: "100%", height: "100%" }}
                  />
                  {model3dLoading && (
                    <div className="absolute inset-0 flex items-center justify-center bg-neutral-100 text-sm text-neutral-500">
                      Carregando modelo 3D…
                    </div>
                  )}
                </>
              ) : selectedItem.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={selectedItem.imageUrl}
                  alt={tr("MenuItem", selectedItem.id, "name", selectedItem.name)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-5xl text-neutral-300">🍽️</div>
              )}
              {selectedItem.imageUrl && selectedItem.modelGlbUrl && (
                <button
                  onClick={toggle3d}
                  className="absolute bottom-3 right-3 rounded-full bg-white/90 px-3 py-1.5 text-xs font-semibold text-neutral-700 shadow"
                >
                  {show3d ? "Ver foto" : "Ver em 3D"}
                </button>
              )}
              <button
                onClick={() => setSelectedItem(null)}
                className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-neutral-700 shadow"
              >
                ✕
              </button>
              {((selectedItem.featuredGroupId !== null && activeFeaturedGroupIds.has(selectedItem.featuredGroupId)) ||
                selectedItem.promotionTitle) && (
                <span
                  className="absolute left-3 top-3 rounded-full px-2 py-1 text-xs font-semibold text-white shadow"
                  style={{
                    backgroundColor: selectedItem.promotionTitle
                      ? selectedItem.promotionBadgeColor ?? accentColor
                      : accentColor,
                  }}
                >
                  {selectedItem.promotionTitle
                    ? tr("Promotion", selectedItem.promotionId ?? "", "title", selectedItem.promotionTitle)
                    : t(lang, "badge_bestseller")}
                </span>
              )}
            </div>
            <div className="p-4">
              <h3 className={`text-lg font-semibold ${productFont}`} style={{ color: productTitleColorOnCard }}>
                {tr("MenuItem", selectedItem.id, "name", selectedItem.name)}
              </h3>
              {selectedItem.description && (
                <p className={`mt-1 text-sm ${descriptionFont}`} style={{ color: descriptionColorOnCard }}>
                  {tr("MenuItem", selectedItem.id, "description", selectedItem.description)}
                </p>
              )}
              {selectedItem.tags.length > 0 && (
                <div className="mt-2">
                  <TagBadges tags={selectedItem.tags} tr={tr} color={tagTextColor} />
                </div>
              )}
              {selectedItem.dietaryTags.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {selectedItem.dietaryTags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs capitalize"
                      style={{ color: tagTextColor }}
                    >
                      {tr("DietaryTag", tag, "label", tag)}
                    </span>
                  ))}
                </div>
              )}
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-xl font-semibold" style={{ color: accentColor }}>
                  {formatCents(selectedItem.finalPriceCents)}
                </span>
                {selectedItem.finalPriceCents !== selectedItem.priceCents && (
                  <span className="text-sm text-neutral-400 line-through">
                    {formatCents(selectedItem.priceCents)}
                  </span>
                )}
              </div>

              {selectedItem.modifierGroups.length > 0 && (
                <div className="mt-4 space-y-4 border-t pt-4">
                  {selectedItem.modifierGroups.map((group) => (
                    <div key={group.id}>
                      <div className="mb-1.5 flex items-center justify-between">
                        <p className="text-sm font-semibold text-neutral-900">
                          {tr("ModifierGroup", group.id, "name", group.name)}
                        </p>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            group.isRequired ? "bg-neutral-900 text-white" : "bg-neutral-100 text-neutral-500"
                          }`}
                        >
                          {group.isRequired ? t(lang, "required_label") : t(lang, "optional_label")}
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        {group.options.map((option) => {
                          const checked = (modalSelections[group.id] ?? []).includes(option.id);
                          return (
                            <button
                              key={option.id}
                              type="button"
                              onClick={() => toggleOption(group, option.id)}
                              className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-sm ${
                                checked ? "border-current bg-neutral-50" : "border-neutral-200"
                              }`}
                              style={checked ? { color: accentColor, borderColor: accentColor } : undefined}
                            >
                              <span className="flex items-center gap-2 text-neutral-900">
                                <span
                                  className={`flex h-4 w-4 shrink-0 items-center justify-center border text-[10px] text-white ${
                                    group.allowMultiple ? "rounded" : "rounded-full"
                                  }`}
                                  style={{
                                    backgroundColor: checked ? accentColor : "white",
                                    borderColor: checked ? accentColor : "#d4d4d4",
                                  }}
                                >
                                  {checked ? "✓" : ""}
                                </span>
                                {tr("ModifierOption", option.id, "name", option.name)}
                              </span>
                              <span className="shrink-0 text-xs text-neutral-500">
                                {group.pricingMode === "ABSOLUTE"
                                  ? formatCents(option.priceCents)
                                  : option.priceCents > 0
                                    ? `+ ${formatCents(option.priceCents)}`
                                    : t(lang, "free_label")}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-4 border-t pt-4">
                <label className="mb-1 block text-sm font-medium text-neutral-700">{t(lang, "notes_label")}</label>
                <textarea
                  value={modalNotes}
                  onChange={(e) => setModalNotes(e.target.value)}
                  placeholder={t(lang, "notes_placeholder")}
                  rows={2}
                  maxLength={300}
                  // text-base (16px): abaixo disso o iOS dá zoom automático
                  // ao focar — e o zoom out ao desfocar nem sempre volta
                  // sozinho, deixando o card fora de posição
                  className="w-full rounded-lg border px-3 py-2 text-base"
                />
              </div>

              <div className="mt-4 flex items-center justify-center gap-4">
                <button
                  onClick={() => setModalQty((q) => Math.max(1, q - 1))}
                  className="flex h-10 w-10 items-center justify-center rounded-full border text-lg text-neutral-700"
                >
                  −
                </button>
                <span className="w-6 text-center text-lg font-medium">{modalQty}</span>
                <button
                  onClick={() => setModalQty((q) => q + 1)}
                  className="flex h-10 w-10 items-center justify-center rounded-full border text-lg text-neutral-700"
                >
                  +
                </button>
              </div>

              {addError && <p className="mt-3 text-center text-sm text-red-600">{addError}</p>}

              <button
                onClick={confirmAddFromModal}
                disabled={addingToCart}
                className="mt-4 w-full rounded-xl py-3 font-semibold text-white disabled:opacity-60"
                style={{ backgroundColor: accentColor }}
              >
                {addingToCart ? t(lang, "sending") : `${t(lang, "add_button")} · ${formatCents(modalUnitPriceCents * modalQty)}`}
              </button>
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
