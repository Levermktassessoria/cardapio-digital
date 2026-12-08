export type Lang = "pt" | "en" | "es" | "fr";

export const EXTRA_LANGUAGES: { code: Lang; label: string; flag: string }[] = [
  { code: "en", label: "English", flag: "🇬🇧" },
  { code: "es", label: "Español", flag: "🇪🇸" },
  { code: "fr", label: "Français", flag: "🇫🇷" },
];

export const ALL_LANGUAGES: { code: Lang; label: string; flag: string }[] = [
  { code: "pt", label: "Português", flag: "🇵🇹" },
  ...EXTRA_LANGUAGES,
];

type UIKey =
  | "tab_menu"
  | "tab_orders"
  | "search_placeholder"
  | "notes_label"
  | "notes_placeholder"
  | "add_button"
  | "send_order"
  | "sending"
  | "cart_item_singular"
  | "cart_item_plural"
  | "cart_visible_note"
  | "no_results"
  | "review_cta"
  | "no_orders_yet"
  | "order_number_prefix"
  | "status_received"
  | "status_preparing"
  | "status_ready"
  | "status_delivered"
  | "status_cancelled"
  | "status_pending_confirmation"
  | "badge_bestseller"
  | "free_label"
  | "required_label"
  | "optional_label"
  | "choose_option_error"
  | "hero_see_menu"
  | "cart_review_cta"
  | "cart_review_title"
  | "cart_back"
  | "cart_table_note"
  | "cart_remove_item"
  | "cart_duplicate_item"
  | "submit_confirm_title"
  | "submit_confirm_confirm"
  | "submit_confirm_cancel"
  | "call_waiter"
  | "call_waiter_sent"
  | "request_bill"
  | "request_bill_sent";

export const UI_STRINGS: Record<Lang, Record<UIKey, string>> = {
  pt: {
    tab_menu: "Cardápio",
    tab_orders: "Meus pedidos",
    search_placeholder: "Buscar no cardápio...",
    notes_label: "Observações (opcional)",
    notes_placeholder: "Ex.: sem cebola, ponto da carne bem passado...",
    add_button: "Adicionar",
    send_order: "Enviar pedido",
    sending: "Enviando...",
    cart_item_singular: "item",
    cart_item_plural: "itens",
    cart_visible_note: "Carrinho da mesa — visível pra todos que escanearam este QR code",
    no_results: "Nada encontrado com esses filtros.",
    review_cta: "⭐ Gostou? Deixe a sua avaliação",
    no_orders_yet: "Ainda não fez nenhum pedido.",
    order_number_prefix: "Pedido #",
    status_received: "Recebido",
    status_preparing: "Em preparação",
    status_ready: "Pronto",
    status_delivered: "Entregue",
    status_cancelled: "Cancelado",
    status_pending_confirmation: "Aguardando confirmação",
    badge_bestseller: "Mais pedido",
    free_label: "grátis",
    required_label: "Obrigatório",
    optional_label: "Opcional",
    choose_option_error: "Escolha uma opção em",
    hero_see_menu: "Ver cardápio",
    cart_review_cta: "Ver pedido",
    cart_review_title: "Seu pedido",
    cart_back: "Voltar",
    cart_table_note:
      "Antes de enviar, confirme que toda a sua mesa já fez o pedido — assim evita erros na cozinha.",
    cart_remove_item: "Remover",
    cart_duplicate_item: "Duplicar",
    submit_confirm_title: "Enviar pedido para a cozinha?",
    submit_confirm_confirm: "Confirmar",
    submit_confirm_cancel: "Cancelar",
    call_waiter: "Chamar empregado",
    call_waiter_sent: "Empregado chamado! Já estamos a caminho.",
    request_bill: "Pedir a conta",
    request_bill_sent: "Conta pedida! Já levamos até a mesa.",
  },
  en: {
    tab_menu: "Menu",
    tab_orders: "My orders",
    search_placeholder: "Search the menu...",
    notes_label: "Notes (optional)",
    notes_placeholder: "E.g.: no onion, well-done steak...",
    add_button: "Add",
    send_order: "Send order",
    sending: "Sending...",
    cart_item_singular: "item",
    cart_item_plural: "items",
    cart_visible_note: "Table cart — visible to everyone who scanned this QR code",
    no_results: "No results for these filters.",
    review_cta: "⭐ Liked it? Leave a review",
    no_orders_yet: "No orders yet.",
    order_number_prefix: "Order #",
    status_received: "Received",
    status_preparing: "Preparing",
    status_ready: "Ready",
    status_delivered: "Delivered",
    status_cancelled: "Cancelled",
    status_pending_confirmation: "Awaiting confirmation",
    badge_bestseller: "Bestseller",
    free_label: "free",
    required_label: "Required",
    optional_label: "Optional",
    choose_option_error: "Choose an option in",
    hero_see_menu: "See menu",
    cart_review_cta: "View order",
    cart_review_title: "Your order",
    cart_back: "Back",
    cart_table_note: "Before sending, make sure everyone at your table has already ordered — this avoids mistakes in the kitchen.",
    cart_remove_item: "Remove",
    cart_duplicate_item: "Duplicate",
    submit_confirm_title: "Send order to the kitchen?",
    submit_confirm_confirm: "Confirm",
    submit_confirm_cancel: "Cancel",
    call_waiter: "Call waiter",
    call_waiter_sent: "Waiter called! On the way.",
    request_bill: "Request bill",
    request_bill_sent: "Bill requested! Bringing it to the table.",
  },
  es: {
    tab_menu: "Carta",
    tab_orders: "Mis pedidos",
    search_placeholder: "Buscar en la carta...",
    notes_label: "Observaciones (opcional)",
    notes_placeholder: "Ej.: sin cebolla, carne bien hecha...",
    add_button: "Añadir",
    send_order: "Enviar pedido",
    sending: "Enviando...",
    cart_item_singular: "artículo",
    cart_item_plural: "artículos",
    cart_visible_note: "Carrito de la mesa — visible para todos los que escanearon este código QR",
    no_results: "No se encontraron resultados con estos filtros.",
    review_cta: "⭐ ¿Te gustó? Deja tu opinión",
    no_orders_yet: "Aún no has hecho ningún pedido.",
    order_number_prefix: "Pedido #",
    status_received: "Recibido",
    status_preparing: "En preparación",
    status_ready: "Listo",
    status_delivered: "Entregado",
    status_cancelled: "Cancelado",
    status_pending_confirmation: "Esperando confirmación",
    badge_bestseller: "Más pedido",
    free_label: "gratis",
    required_label: "Obligatorio",
    optional_label: "Opcional",
    choose_option_error: "Elige una opción en",
    hero_see_menu: "Ver carta",
    cart_review_cta: "Ver pedido",
    cart_review_title: "Tu pedido",
    cart_back: "Volver",
    cart_table_note: "Antes de enviar, confirma que toda tu mesa ya ha hecho el pedido — así evitas errores en la cocina.",
    cart_remove_item: "Quitar",
    cart_duplicate_item: "Duplicar",
    submit_confirm_title: "¿Enviar pedido a la cocina?",
    submit_confirm_confirm: "Confirmar",
    submit_confirm_cancel: "Cancelar",
    call_waiter: "Llamar al camarero",
    call_waiter_sent: "¡Camarero llamado! Ya vamos para allá.",
    request_bill: "Pedir la cuenta",
    request_bill_sent: "¡Cuenta pedida! Ya la llevamos a la mesa.",
  },
  fr: {
    tab_menu: "Carte",
    tab_orders: "Mes commandes",
    search_placeholder: "Rechercher dans la carte...",
    notes_label: "Remarques (facultatif)",
    notes_placeholder: "Ex. : sans oignon, viande bien cuite...",
    add_button: "Ajouter",
    send_order: "Envoyer la commande",
    sending: "Envoi...",
    cart_item_singular: "article",
    cart_item_plural: "articles",
    cart_visible_note: "Panier de la table — visible par tous ceux qui ont scanné ce code QR",
    no_results: "Aucun résultat pour ces filtres.",
    review_cta: "⭐ Vous avez aimé ? Laissez un avis",
    no_orders_yet: "Aucune commande pour le moment.",
    order_number_prefix: "Commande n°",
    status_received: "Reçue",
    status_preparing: "En préparation",
    status_ready: "Prête",
    status_delivered: "Livrée",
    status_cancelled: "Annulée",
    status_pending_confirmation: "En attente de confirmation",
    badge_bestseller: "Le plus commandé",
    free_label: "gratuit",
    required_label: "Obligatoire",
    optional_label: "Facultatif",
    choose_option_error: "Choisissez une option dans",
    hero_see_menu: "Voir la carte",
    cart_review_cta: "Voir la commande",
    cart_review_title: "Votre commande",
    cart_back: "Retour",
    cart_table_note: "Avant d'envoyer, vérifiez que toute votre table a déjà commandé — cela évite les erreurs en cuisine.",
    cart_remove_item: "Retirer",
    cart_duplicate_item: "Dupliquer",
    submit_confirm_title: "Envoyer la commande en cuisine ?",
    submit_confirm_confirm: "Confirmer",
    submit_confirm_cancel: "Annuler",
    call_waiter: "Appeler le serveur",
    call_waiter_sent: "Serveur appelé ! On arrive.",
    request_bill: "Demander l'addition",
    request_bill_sent: "Addition demandée ! On vous l'apporte.",
  },
};

export function t(lang: Lang, key: UIKey): string {
  return UI_STRINGS[lang]?.[key] ?? UI_STRINGS.pt[key];
}
