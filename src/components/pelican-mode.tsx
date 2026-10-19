"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { useLocale } from "@/i18n/locale-provider";
import { PELICAN_LOGO_ACTIVATION_EVENT } from "@/lib/pelican-mode";
import { PelicanBike } from "@/components/pelican-bike";

const ACTIVATION_WINDOW_MS = 3_000;

export function PelicanMode() {
  const { locale } = useLocale();
  const [isOpen, setIsOpen] = useState(false);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let clickCount = 0;
    let windowStartedAt = 0;
    let resetTimer = 0;

    const reset = () => {
      clickCount = 0;
      windowStartedAt = 0;
      window.clearTimeout(resetTimer);
    };

    const handleLogoActivation = () => {
      const now = Date.now();
      if (now - windowStartedAt > ACTIVATION_WINDOW_MS) {
        clickCount = 0;
        windowStartedAt = now;
        window.clearTimeout(resetTimer);
        resetTimer = window.setTimeout(reset, ACTIVATION_WINDOW_MS);
      }

      clickCount += 1;
      if (clickCount >= 5) {
        reset();
        setIsOpen(true);
      }
    };

    window.addEventListener(PELICAN_LOGO_ACTIVATION_EVENT, handleLogoActivation);
    return () => {
      window.removeEventListener(PELICAN_LOGO_ACTIVATION_EVENT, handleLogoActivation);
      reset();
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setIsOpen(false);
        return;
      }

      if (event.key !== "Tab") return;
      const dialog = document.querySelector<HTMLElement>("[data-pelican-dialog]");
      const focusable = dialog?.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])');
      if (!focusable?.length) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      if (previouslyFocused?.isConnected) previouslyFocused.focus();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const text = locale === "zh"
    ? { eyebrow: "Atlas Research · 藏在眼前", title: "你发现了一个秘密。", subtitle: "鹈鹕模式 · Atlas 彩蛋 #001", caption: "连鹈鹕也有值得探索的问题。", signature: "给你的一段小小绕路", close: "关闭彩蛋" }
    : { eyebrow: "Atlas Research · Hidden in plain sight", title: "You've discovered a secret.", subtitle: "Pelican Mode · Atlas Easter Egg #001", caption: "Even pelicans have questions worth exploring.", signature: "A LITTLE DETOUR, JUST FOR YOU", close: "Close Easter Egg" };

  return (
    <div
      className="pelican-modal-backdrop"
      onClick={(event) => { if (event.target === event.currentTarget) setIsOpen(false); }}
    >
      <section aria-describedby="pelican-subtitle" aria-labelledby="pelican-title" aria-modal="true" className="pelican-modal" data-pelican-dialog role="dialog">
        <button aria-label={text.close} className="pelican-close" onClick={() => setIsOpen(false)} ref={closeButtonRef} type="button">
          <X aria-hidden="true" size={18} />
        </button>
        <div className="pelican-modal__eyebrow"><span /> {text.eyebrow}</div>
        <h2 id="pelican-title">{text.title}</h2>
        <p className="pelican-modal__subtitle" id="pelican-subtitle">{text.subtitle}</p>
        <div className="pelican-scene"><PelicanBike locale={locale} /></div>
        <p className="pelican-modal__caption">{text.caption}</p>
        <div aria-hidden="true" className="pelican-modal__signature">{text.signature}</div>
      </section>
    </div>
  );
}
