import type { MouseEvent } from "react";

export const PELICAN_LOGO_ACTIVATION_EVENT = "atlas:pelican-logo-activation";

export function trackAtlasLogoActivation(event: MouseEvent<HTMLAnchorElement>) {
  if (
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey ||
    typeof window === "undefined"
  ) {
    return;
  }

  window.dispatchEvent(new Event(PELICAN_LOGO_ACTIVATION_EVENT));
}
