import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AdsterraViewportVariant,
  HOMEPAGE_ADSTERRA_BANNERS,
  JOB_DETAIL_ADSTERRA_PLACEMENT
} from '../config/adsterraPlacements';

type BannerStatus = 'loading' | 'ready' | 'fallback';

interface AdBannerProps {
  className?: string;
}

interface JobDetailAdBannerProps {
  jobId: string;
  className?: string;
}

const DESKTOP_BREAKPOINT_QUERY = '(min-width: 768px)';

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

function getViewportVariant(): AdsterraViewportVariant {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return 'desktop';
  }
  return window.matchMedia(DESKTOP_BREAKPOINT_QUERY).matches ? 'desktop' : 'mobile';
}

function useViewportVariant(): AdsterraViewportVariant {
  const [variant, setVariant] = useState<AdsterraViewportVariant>(getViewportVariant);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mediaQuery = window.matchMedia(DESKTOP_BREAKPOINT_QUERY);
    const handleBreakpointChange = () => {
      const next: AdsterraViewportVariant = mediaQuery.matches ? 'desktop' : 'mobile';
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

  return variant;
}

function hasRenderedAdNode(slotEl: HTMLElement): boolean {
  if (slotEl.querySelector('iframe')) {
    return true;
  }
  return Array.from(slotEl.children).some(child => {
    if (child.tagName === 'SCRIPT') return false;
    if (child.children.length > 0) return true;
    if (child.querySelector('iframe, img, a')) return true;
    return child.getBoundingClientRect().height > 10;
  });
}

function parseAtOptionsDimensions(rawHtml: string): { width: number | null; height: number | null; key: string | null } {
  const widthMatch = rawHtml.match(/['"]?width['"]?\s*:\s*(\d+)/i);
  const heightMatch = rawHtml.match(/['"]?height['"]?\s*:\s*(\d+)/i);
  const keyMatch = rawHtml.match(/['"]?key['"]?\s*:\s*['"]([a-zA-Z0-9_-]+)['"]/i);
  return {
    width: widthMatch ? Number(widthMatch[1]) : null,
    height: heightMatch ? Number(heightMatch[1]) : null,
    key: keyMatch ? keyMatch[1] : null
  };
}

/**
 * Existing Homepage Adsterra Banner (Desktop 728x90, Mobile 320x50).
 * Positioned above "Latest Job Opportunities Across the GCC".
 */
export const AdBanner: React.FC<AdBannerProps> = ({ className = '' }) => {
  const slotRef = useRef<HTMLDivElement | null>(null);
  const hasMountedOnceRef = useRef(false);
  const variant = useViewportVariant();
  const [status, setStatus] = useState<BannerStatus>('loading');

  useEffect(() => {
    const slotEl = slotRef.current;
    if (!slotEl) return;

    const banner = HOMEPAGE_ADSTERRA_BANNERS[variant];
    let cancelled = false;
    let fallbackTimer: number | undefined;
    let observer: MutationObserver | undefined;

    const isResizeSwitch = hasMountedOnceRef.current;
    hasMountedOnceRef.current = true;
    const injectDelayMs = isResizeSwitch ? 150 : 0;

    setStatus('loading');

    const checkRenderedAd = () => {
      if (cancelled || !slotEl) return false;
      if (slotEl.querySelector('iframe')) {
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

/**
 * Job Details Page Adsterra Placement (between Job Overview and Position Details).
 * Supports both Adsterra Native Banner and Standard Banner embed codes configured
 * in `src/config/adsterraPlacements.ts`. Re-initializes cleanly on SPA navigation
 * between job listings and avoids duplicate execution across React re-renders.
 */
export const JobDetailAdBanner: React.FC<JobDetailAdBannerProps> = ({ jobId, className = '' }) => {
  const slotRef = useRef<HTMLDivElement | null>(null);
  const variant = useViewportVariant();
  const [failedInstanceKey, setFailedInstanceKey] = useState<string | null>(null);

  const activeHtml = useMemo(() => {
    if (!JOB_DETAIL_ADSTERRA_PLACEMENT.enabled) return '';
    const candidate =
      variant === 'desktop'
        ? JOB_DETAIL_ADSTERRA_PLACEMENT.desktopRawEmbedHtml || JOB_DETAIL_ADSTERRA_PLACEMENT.rawEmbedHtml
        : JOB_DETAIL_ADSTERRA_PLACEMENT.mobileRawEmbedHtml || JOB_DETAIL_ADSTERRA_PLACEMENT.rawEmbedHtml;
    return candidate.trim();
  }, [variant]);

  const parsedMeta = useMemo(() => parseAtOptionsDimensions(activeHtml), [activeHtml]);
  const instanceKey = activeHtml ? `${jobId}::${variant}::${activeHtml.length}` : '';
  const isFailed = Boolean(instanceKey) && failedInstanceKey === instanceKey;

  useEffect(() => {
    if (!activeHtml || !instanceKey) return;
    const slotEl = slotRef.current;
    if (!slotEl) return;

    let cancelled = false;
    let fallbackTimer: number | undefined;
    let observer: MutationObserver | undefined;

    const checkRenderedAd = () => {
      if (cancelled || !slotEl) return false;
      if (hasRenderedAdNode(slotEl)) {
        if (fallbackTimer !== undefined) {
          window.clearTimeout(fallbackTimer);
          fallbackTimer = undefined;
        }
        return true;
      }
      return false;
    };

    const injectTimer = window.setTimeout(() => {
      if (cancelled || !slotEl) return;

      slotEl.replaceChildren();

      const template = document.createElement('template');
      template.innerHTML = activeHtml;

      const scriptNodes: HTMLScriptElement[] = [];
      const nonScriptNodes: Node[] = [];

      Array.from(template.content.childNodes).forEach(node => {
        if (node.nodeType === Node.ELEMENT_NODE && (node as Element).tagName === 'SCRIPT') {
          scriptNodes.push(node as HTMLScriptElement);
        } else {
          // Also collect any nested script elements if wrapped in a parent tag
          if (node.nodeType === Node.ELEMENT_NODE) {
            const nestedScripts = Array.from((node as Element).querySelectorAll('script'));
            nestedScripts.forEach(s => {
              scriptNodes.push(s);
              s.remove();
            });
          }
          nonScriptNodes.push(node);
        }
      });

      // Append non-script elements (e.g., Native Banner <div id="container-..."></div>) first
      // so the target container exists in the DOM before the invoke script runs.
      nonScriptNodes.forEach(node => {
        slotEl.appendChild(node.cloneNode(true));
      });

      observer = new MutationObserver(() => {
        checkRenderedAd();
      });
      observer.observe(slotEl, { childList: true, subtree: true });

      let externalScriptCount = 0;
      let settledExternalScripts = 0;
      let erroredExternalScripts = 0;

      const scheduleEmptyCheck = (delayMs: number) => {
        if (fallbackTimer !== undefined) window.clearTimeout(fallbackTimer);
        fallbackTimer = window.setTimeout(() => {
          if (!cancelled && !checkRenderedAd()) {
            setFailedInstanceKey(instanceKey);
          }
        }, delayMs);
      };

      scriptNodes.forEach(origScript => {
        const script = document.createElement('script');
        Array.from(origScript.attributes).forEach(attr => {
          script.setAttribute(attr.name, attr.value);
        });

        if (origScript.src) {
          externalScriptCount += 1;
          script.async = true;
          script.onload = () => {
            if (cancelled) return;
            settledExternalScripts += 1;
            if (!checkRenderedAd() && settledExternalScripts >= externalScriptCount) {
              scheduleEmptyCheck(2000);
            }
          };
          script.onerror = () => {
            if (cancelled) return;
            settledExternalScripts += 1;
            erroredExternalScripts += 1;
            if (erroredExternalScripts >= externalScriptCount && !checkRenderedAd()) {
              if (fallbackTimer !== undefined) {
                window.clearTimeout(fallbackTimer);
                fallbackTimer = undefined;
              }
              setFailedInstanceKey(instanceKey);
            }
          };
        } else if (origScript.textContent) {
          script.textContent = origScript.textContent;
        }

        slotEl.appendChild(script);
      });

      if (externalScriptCount > 0) {
        scheduleEmptyCheck(6000);
      } else if (!checkRenderedAd()) {
        setFailedInstanceKey(instanceKey);
      }
    }, 0);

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
      if (typeof window !== 'undefined' && parsedMeta.key && window.atOptions?.key === parsedMeta.key) {
        delete window.atOptions;
      }
    };
  }, [activeHtml, instanceKey, parsedMeta.key]);

  // Do not render empty boxes or blank space when unconfigured or blocked/unavailable.
  if (!activeHtml || isFailed) {
    return null;
  }

  const fixedBoxStyle: React.CSSProperties | undefined =
    parsedMeta.width && parsedMeta.height
      ? {
          width: `${parsedMeta.width}px`,
          maxWidth: '100%',
          minHeight: `${parsedMeta.height}px`
        }
      : undefined;

  return (
    <aside
      aria-label="Advertisement"
      className={`w-full max-w-full flex justify-center overflow-hidden ${className}`}
    >
      <div
        ref={slotRef}
        style={fixedBoxStyle}
        className={
          fixedBoxStyle
            ? 'mx-auto max-w-full flex items-center justify-center overflow-hidden'
            : 'w-full max-w-full flex flex-col items-center justify-center overflow-hidden'
        }
      />
    </aside>
  );
};
