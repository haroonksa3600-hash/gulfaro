import React, { useEffect, useRef, useState } from 'react';

type BannerVariant = 'desktop' | 'mobile';
type BannerStatus = 'loading' | 'ready' | 'fallback';

interface AdBannerProps {
  className?: string;
}

interface AdsterraBannerConfig {
  key: string;
  format: 'iframe';
  height: number;
  width: number;
  params: Record<string, never>;
  scriptUrl: string;
}

const DESKTOP_BREAKPOINT_QUERY = '(min-width: 768px)';

const ADSTERRA_BANNERS: Record<BannerVariant, AdsterraBannerConfig> = {
  desktop: {
    key: '186b809c8b5fb74f0ef748a4ff049b13',
    format: 'iframe',
    height: 90,
    width: 728,
    params: {},
    scriptUrl: 'https://bauval.org/22/186b809c8b5fb74f0ef748a4ff049b13'
  },
  mobile: {
    key: '5755c14b064d4ebf5453ec4f885c47b0',
    format: 'iframe',
    height: 50,
    width: 320,
    params: {},
    scriptUrl: 'https://bauval.org/22/5755c14b064d4ebf5453ec4f885c47b0'
  }
};

declare global {
  interface Window {
    atOptions?: {
      key: string;
      format: string;
      height: number;
      width: number;
      params: Record<string, unknown>;
    };
  }
}

function getViewportVariant(): BannerVariant {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return 'desktop';
  }
  return window.matchMedia(DESKTOP_BREAKPOINT_QUERY).matches ? 'desktop' : 'mobile';
}

export const AdBanner: React.FC<AdBannerProps> = ({ className = '' }) => {
  const slotRef = useRef<HTMLDivElement | null>(null);
  const hasMountedOnceRef = useRef(false);
  const [variant, setVariant] = useState<BannerVariant>(getViewportVariant);
  const [status, setStatus] = useState<BannerStatus>('loading');

  // Subscribe only to 768px breakpoint crossings so same-tier resizes never reload ads.
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mediaQuery = window.matchMedia(DESKTOP_BREAKPOINT_QUERY);
    const handleBreakpointChange = () => {
      const next: BannerVariant = mediaQuery.matches ? 'desktop' : 'mobile';
      setVariant(prev => (prev === next ? prev : next));
    };

    handleBreakpointChange();

    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleBreakpointChange);
      return () => mediaQuery.removeEventListener('change', handleBreakpointChange);
    }

    mediaQuery.addListener(handleBreakpointChange);
    return () => mediaQuery.removeListener(handleBreakpointChange);
  }, []);

  useEffect(() => {
    const slotEl = slotRef.current;
    if (!slotEl) return;

    const banner = ADSTERRA_BANNERS[variant];
    let cancelled = false;
    let fallbackTimer: number | undefined;
    let observer: MutationObserver | undefined;

    const isResizeSwitch = hasMountedOnceRef.current;
    hasMountedOnceRef.current = true;
    const injectDelayMs = isResizeSwitch ? 150 : 0;

    setStatus('loading');

    const checkRenderedAd = () => {
      if (cancelled || !slotEl) return false;
      const hasIframe = Boolean(slotEl.querySelector('iframe'));
      if (hasIframe) {
        if (fallbackTimer !== undefined) {
          window.clearTimeout(fallbackTimer);
          fallbackTimer = undefined;
        }
        setStatus('ready');
        return true;
      }
      return false;
    };

    const injectTimer = window.setTimeout(() => {
      if (cancelled || !slotEl) return;

      slotEl.replaceChildren();
      slotEl.dataset.adsterraKey = banner.key;

      // Set exact global atOptions synchronously immediately before appending the Adsterra script.
      window.atOptions = {
        key: banner.key,
        format: banner.format,
        height: banner.height,
        width: banner.width,
        params: { ...banner.params }
      };

      observer = new MutationObserver(() => {
        checkRenderedAd();
      });
      observer.observe(slotEl, { childList: true, subtree: true });

      const script = document.createElement('script');
      script.setAttribute('data-cfasync', 'false');
      script.src = banner.scriptUrl;
      script.async = true;

      script.onload = () => {
        if (cancelled) return;
        if (!checkRenderedAd()) {
          if (fallbackTimer !== undefined) window.clearTimeout(fallbackTimer);
          fallbackTimer = window.setTimeout(() => {
            if (!cancelled && !checkRenderedAd()) {
              setStatus('fallback');
            }
          }, 1500);
        }
      };

      script.onerror = () => {
        if (cancelled) return;
        if (fallbackTimer !== undefined) {
          window.clearTimeout(fallbackTimer);
          fallbackTimer = undefined;
        }
        setStatus('fallback');
      };

      // Safety fallback if the external ad script is blocked or does not populate an iframe.
      fallbackTimer = window.setTimeout(() => {
        if (!cancelled && !checkRenderedAd()) {
          setStatus('fallback');
        }
      }, 5000);

      slotEl.appendChild(script);
    }, injectDelayMs);

    return () => {
      cancelled = true;
      window.clearTimeout(injectTimer);
      if (fallbackTimer !== undefined) {
        window.clearTimeout(fallbackTimer);
      }
      if (observer) {
        observer.disconnect();
      }
      slotEl.replaceChildren();
      delete slotEl.dataset.adsterraKey;
      if (typeof window !== 'undefined' && window.atOptions?.key === banner.key) {
        delete window.atOptions;
      }
    };
  }, [variant]);

  const isDesktop = variant === 'desktop';
  const isCollapsed = status === 'fallback';

  return (
    <aside
      aria-label="Advertisement"
      className={
        isCollapsed
          ? `w-full h-0 overflow-hidden m-0 p-0 ${className}`
          : `w-full pt-6 flex justify-center ${className}`
      }
    >
      <div
        className={
          isCollapsed
            ? 'w-0 h-0 overflow-hidden'
            : isDesktop
            ? 'mx-auto w-[728px] max-w-full h-[90px] flex items-center justify-center overflow-hidden'
            : 'mx-auto w-[320px] max-w-full h-[50px] flex items-center justify-center overflow-hidden'
        }
      >
        <div
          ref={slotRef}
          className="w-full h-full flex items-center justify-center overflow-hidden"
        />
      </div>
    </aside>
  );
};
