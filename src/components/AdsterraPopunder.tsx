import React, { useEffect } from 'react';
import { ADSTERRA_POPUNDER_CONFIG } from '../config/adsterraPlacements';

interface AdsterraPopunderProps {
  enabled: boolean;
}

// Module-level singleton guard ensures the Popunder script is initialized strictly once
// across React re-renders, StrictMode double-mounts, and SPA navigation.
let popunderInitialized = false;

/**
 * Loads the approved Adsterra Popunder script once on eligible public pages.
 * Completely independent from banner containers and global `atOptions` state.
 */
export const AdsterraPopunder: React.FC<AdsterraPopunderProps> = ({ enabled }) => {
  useEffect(() => {
    if (!enabled || !ADSTERRA_POPUNDER_CONFIG.enabled) return;
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    if (popunderInitialized) return;

    const existingScript = document.querySelector(
      `script[src="${ADSTERRA_POPUNDER_CONFIG.scriptUrl}"]`
    );
    if (existingScript) {
      popunderInitialized = true;
      return;
    }

    let cancelled = false;
    const injectTimer = window.setTimeout(() => {
      if (cancelled || popunderInitialized) return;

      if (document.querySelector(`script[src="${ADSTERRA_POPUNDER_CONFIG.scriptUrl}"]`)) {
        popunderInitialized = true;
        return;
      }

      const targetParent = document.head || document.body;
      if (!targetParent) return;

      const script = document.createElement('script');
      script.setAttribute('data-cfasync', ADSTERRA_POPUNDER_CONFIG.dataCfasync);
      script.src = ADSTERRA_POPUNDER_CONFIG.scriptUrl;
      script.onerror = () => {
        // Ignore network/adblock load failures silently without disrupting website functionality.
      };

      popunderInitialized = true;
      targetParent.appendChild(script);
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(injectTimer);
    };
  }, [enabled]);

  return null;
};
