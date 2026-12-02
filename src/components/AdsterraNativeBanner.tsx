import React, { useEffect, useRef, useState } from 'react';
import { ADSTERRA_NATIVE_BANNER_CONFIG } from '../config/adsterraPlacements';

interface AdsterraNativeBannerProps {
  className?: string;
}

type NativeStatus = 'loading' | 'ready' | 'hidden';

// Module-level singletons ensure:
// 1. The Adsterra script is injected strictly once globally across the app lifecycle.
// 2. The exact container ID (`container-a19585ec845296c2778ea61a8bc929fa`) remains unique
//    and preserves its rendered ad content across SPA route transitions without re-running scripts.
let persistentNativeContainer: HTMLDivElement | null = null;
let nativeScriptInjected = false;
let globalNativeStatus: NativeStatus = 'loading';
let containerObserver: MutationObserver | null = null;
let emptyFallbackTimer: number | undefined;
const statusListeners = new Set<(status: NativeStatus) => void>();

function notifyNativeStatus(next: NativeStatus) {
  if (globalNativeStatus === next) return;
  globalNativeStatus = next;
  statusListeners.forEach(listener => listener(next));
}

function hasPopulatedAdContent(container: HTMLElement): boolean {
  if (container.children.length > 0) return true;
  return Boolean(container.textContent && container.textContent.trim().length > 0);
}

function getOrCreatePersistentContainer(): HTMLDivElement {
  if (!persistentNativeContainer) {
    const existing = document.getElementById(ADSTERRA_NATIVE_BANNER_CONFIG.containerId);
    if (existing instanceof HTMLDivElement) {
      persistentNativeContainer = existing;
    } else {
      const div = document.createElement('div');
      div.id = ADSTERRA_NATIVE_BANNER_CONFIG.containerId;
      div.className = 'w-full max-w-full overflow-hidden';
      persistentNativeContainer = div;
    }
  }
  return persistentNativeContainer;
}

function ensureContainerObserver(container: HTMLDivElement) {
  if (globalNativeStatus === 'ready') return;
  if (hasPopulatedAdContent(container)) {
    if (emptyFallbackTimer !== undefined) {
      window.clearTimeout(emptyFallbackTimer);
      emptyFallbackTimer = undefined;
    }
    notifyNativeStatus('ready');
    return;
  }

  if (!containerObserver) {
    containerObserver = new MutationObserver(() => {
      if (hasPopulatedAdContent(container)) {
        if (emptyFallbackTimer !== undefined) {
          window.clearTimeout(emptyFallbackTimer);
          emptyFallbackTimer = undefined;
        }
        notifyNativeStatus('ready');
        if (containerObserver) {
          containerObserver.disconnect();
          containerObserver = null;
        }
      }
    });
    containerObserver.observe(container, { childList: true, subtree: true });
  }
}

function ensureNativeScriptLoadedOnce(container: HTMLDivElement) {
  const existingScript = document.querySelector(
    `script[src="${ADSTERRA_NATIVE_BANNER_CONFIG.scriptUrl}"]`
  );
  if (existingScript || nativeScriptInjected) {
    nativeScriptInjected = true;
    return;
  }

  nativeScriptInjected = true;
  const script = document.createElement('script');
  script.async = true;
  script.setAttribute('fetchpriority', ADSTERRA_NATIVE_BANNER_CONFIG.fetchPriority);
  script.setAttribute('data-cfasync', ADSTERRA_NATIVE_BANNER_CONFIG.dataCfasync);
  script.src = ADSTERRA_NATIVE_BANNER_CONFIG.scriptUrl;

  script.onload = () => {
    if (hasPopulatedAdContent(container)) {
      if (emptyFallbackTimer !== undefined) {
        window.clearTimeout(emptyFallbackTimer);
        emptyFallbackTimer = undefined;
      }
      notifyNativeStatus('ready');
    } else if (globalNativeStatus === 'loading') {
      if (emptyFallbackTimer !== undefined) window.clearTimeout(emptyFallbackTimer);
      emptyFallbackTimer = window.setTimeout(() => {
        if (!hasPopulatedAdContent(container)) {
          notifyNativeStatus('hidden');
        }
      }, 3000);
    }
  };

  script.onerror = () => {
    if (emptyFallbackTimer !== undefined) {
      window.clearTimeout(emptyFallbackTimer);
      emptyFallbackTimer = undefined;
    }
    if (!hasPopulatedAdContent(container)) {
      notifyNativeStatus('hidden');
    }
  };

  if (emptyFallbackTimer === undefined) {
    emptyFallbackTimer = window.setTimeout(() => {
      if (!hasPopulatedAdContent(container) && globalNativeStatus === 'loading') {
        notifyNativeStatus('hidden');
      }
    }, 6000);
  }

  const targetParent = document.head || document.body;
  if (targetParent) {
    targetParent.appendChild(script);
  }
}

/**
 * Responsive Adsterra Native Banner component.
 * Renders the exact `#container-a19585ec845296c2778ea61a8bc929fa` host with an
 * "Advertisement" label while loading the Adsterra script strictly once globally.
 */
export const AdsterraNativeBanner: React.FC<AdsterraNativeBannerProps> = ({ className = '' }) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [status, setStatus] = useState<NativeStatus>(globalNativeStatus);

  useEffect(() => {
    statusListeners.add(setStatus);
    setStatus(globalNativeStatus);
    return () => {
      statusListeners.delete(setStatus);
    };
  }, []);

  useEffect(() => {
    if (!ADSTERRA_NATIVE_BANNER_CONFIG.enabled) return;
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const hostEl = hostRef.current;
    if (!hostEl) return;

    const container = getOrCreatePersistentContainer();
    if (container.parentNode !== hostEl) {
      hostEl.replaceChildren(container);
    }

    ensureContainerObserver(container);
    ensureNativeScriptLoadedOnce(container);

    return () => {
      if (container.parentNode === hostEl) {
        hostEl.removeChild(container);
      }
    };
  }, []);

  if (!ADSTERRA_NATIVE_BANNER_CONFIG.enabled || status === 'hidden') {
    return null;
  }

  return (
    <aside
      aria-label="Advertisement"
      className={`w-full max-w-full overflow-hidden rounded-xl border border-slate-200/90 bg-white px-3 py-3 sm:px-4 sm:py-3.5 ${className}`}
    >
      <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-1.5">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          Advertisement
        </span>
      </div>
      <div
        ref={hostRef}
        className="w-full max-w-full min-w-0 overflow-hidden flex flex-col items-center justify-center"
      />
    </aside>
  );
};
