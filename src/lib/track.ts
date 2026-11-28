declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
    gtag?: (...args: unknown[]) => void;
  }
}

export function trackEvent(
  fbEventName: string,
  gaEventName: string,
  params?: Record<string, unknown>
) {
  if (typeof window === "undefined") return;
  window.fbq?.("track", fbEventName, params);
  window.gtag?.("event", gaEventName, params);
}

export const trackViewContent = (params?: Record<string, unknown>) =>
  trackEvent("ViewContent", "view_item", params);

export const trackAddToCart = (params?: Record<string, unknown>) =>
  trackEvent("AddToCart", "add_to_cart", params);

export const trackOrderPlaced = (params?: Record<string, unknown>) =>
  trackEvent("Purchase", "purchase", params);
