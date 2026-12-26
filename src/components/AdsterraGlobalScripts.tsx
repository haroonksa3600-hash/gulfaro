import { useEffect } from 'react';

const POPUNDER_SRC = 'https://abscloud.org/1/03142ef62bb63054bd988e69c2e19502';
const POPUNDER_SCRIPT_ID = 'adsterra-popunder-script';

const SOCIAL_BAR_SRC = 'https://bauval.org/14/6a972e07cfd60be282b1d9aa36ccad0c';
const SOCIAL_BAR_SCRIPT_ID = 'adsterra-social-bar-script';

const AD_DOMAIN_MARKERS = ['bauval.org', 'abscloud.org', 'adsterra'];
const SOCIAL_BAR_HIDDEN_ATTR = 'data-gulfaro-social-bar-hidden';
const SOCIAL_BAR_PREV_DISPLAY_ATTR = 'data-gulfaro-prev-display';
const SOCIAL_BAR_TAG_ATTR = 'data-gulfaro-social-bar-node';

declare global {
  interface Window {
    __GULFARO_ADSTERRA_POPUNDER_LOADED__?: boolean;
    __GULFARO_ADSTERRA_SOCIAL_BAR_LOADED__?: boolean;
    __GULFARO_ADSTERRA_BODY_OBSERVER__?: MutationObserver;
  }
}

function isProtectedNode(el: HTMLElement): boolean {
  if (!el || el === document.documentElement || el === document.body) return true;
  if (el.id === 'root') return true;
  const tag = el.tagName;
  if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'LINK' || tag === 'NOSCRIPT' || tag === 'TEMPLATE') {
    return true;
  }
  return false;
}

function matchesAdsterraSignature(el: HTMLElement): boolean {
  if (isProtectedNode(el)) return false;
  if (el.getAttribute(SOCIAL_BAR_TAG_ATTR) === 'true') return true;

  const id = (el.id || '').toLowerCase();
  const className = typeof el.className === 'string' ? el.className.toLowerCase() : '';
  const src = (el.getAttribute('src') || '').toLowerCase();
  const dataAttrs = el.attributes
    ? Array.from(el.attributes)
        .map(a => `${a.name}=${a.value}`.toLowerCase())
        .join(' ')
    : '';

  if (AD_DOMAIN_MARKERS.some(marker => id.includes(marker) || className.includes(marker) || src.includes(marker) || dataAttrs.includes(marker))) {
    return true;
  }

  // Check immediate descendants (iframes / links / scripts) injected by the Social Bar container
  const media = el.querySelectorAll('iframe, script, a, img');
  for (let i = 0; i < media.length; i += 1) {
    const child = media[i];
    const childSrc = (child.getAttribute('src') || '').toLowerCase();
    const childHref = (child.getAttribute('href') || '').toLowerCase();
    if (AD_DOMAIN_MARKERS.some(marker => childSrc.includes(marker) || childHref.includes(marker))) {
      return true;
    }
  }

  return false;
}

function tagPotentialSocialBarNodes() {
  if (typeof document === 'undefined' || !document.body) return;
  const children = Array.from(document.body.children);
  for (const child of children) {
    if (child instanceof HTMLElement && matchesAdsterraSignature(child)) {
      child.setAttribute(SOCIAL_BAR_TAG_ATTR, 'true');
    }
  }
}

export function setSocialBarVisibility(visible: boolean) {
  if (typeof document === 'undefined' || !document.body) return;
  tagPotentialSocialBarNodes();

  const nodes = document.body.querySelectorAll<HTMLElement>(`[${SOCIAL_BAR_TAG_ATTR}="true"]`);
  nodes.forEach(node => {
    if (isProtectedNode(node)) return;
    if (!visible) {
      if (node.getAttribute(SOCIAL_BAR_HIDDEN_ATTR) !== 'true') {
        node.setAttribute(SOCIAL_BAR_PREV_DISPLAY_ATTR, node.style.display || '');
        node.setAttribute(SOCIAL_BAR_HIDDEN_ATTR, 'true');
      }
      node.style.setProperty('display', 'none', 'important');
      node.style.setProperty('visibility', 'hidden', 'important');
      node.style.setProperty('pointer-events', 'none', 'important');
    } else if (node.getAttribute(SOCIAL_BAR_HIDDEN_ATTR) === 'true') {
      const prevDisplay = node.getAttribute(SOCIAL_BAR_PREV_DISPLAY_ATTR) || '';
      if (prevDisplay) {
        node.style.display = prevDisplay;
      } else {
        node.style.removeProperty('display');
      }
      node.style.removeProperty('visibility');
      node.style.removeProperty('pointer-events');
      node.removeAttribute(SOCIAL_BAR_HIDDEN_ATTR);
      node.removeAttribute(SOCIAL_BAR_PREV_DISPLAY_ATTR);
    }
  });
}

function ensureSocialBarObserver(enabledRef: { current: boolean }) {
  if (typeof window === 'undefined' || typeof MutationObserver === 'undefined' || !document.body) {
    return;
  }
  if (window.__GULFARO_ADSTERRA_BODY_OBSERVER__) return;

  const observer = new MutationObserver(mutations => {
    for (const mutation of mutations) {
      for (const added of Array.from(mutation.addedNodes)) {
        if (!(added instanceof HTMLElement)) continue;
        if (isProtectedNode(added)) continue;
        // Tag any direct body node injected after Social Bar runs when it matches ad signatures
        // or is a fixed-position overlay wrapper/iframe not belonging to #root
        if (matchesAdsterraSignature(added)) {
          added.setAttribute(SOCIAL_BAR_TAG_ATTR, 'true');
          if (!enabledRef.current) {
            setSocialBarVisibility(false);
          }
        }
      }
    }
  });

  observer.observe(document.body, { childList: true });
  window.__GULFARO_ADSTERRA_BODY_OBSERVER__ = observer;
}

function injectPopunderOnce() {
  if (typeof window === 'undefined' || typeof document === 'undefined' || !document.head) return;
  if (
    window.__GULFARO_ADSTERRA_POPUNDER_LOADED__ ||
    document.getElementById(POPUNDER_SCRIPT_ID) ||
    document.querySelector(`script[src="${POPUNDER_SRC}"]`)
  ) {
    window.__GULFARO_ADSTERRA_POPUNDER_LOADED__ = true;
    return;
  }

  const script = document.createElement('script');
  script.id = POPUNDER_SCRIPT_ID;
  script.setAttribute('data-cfasync', 'false');
  script.src = POPUNDER_SRC;
  document.head.appendChild(script);
  window.__GULFARO_ADSTERRA_POPUNDER_LOADED__ = true;
}

function injectSocialBarOnce(enabledRef: { current: boolean }) {
  if (typeof window === 'undefined' || typeof document === 'undefined' || !document.body) return;
  ensureSocialBarObserver(enabledRef);

  if (
    window.__GULFARO_ADSTERRA_SOCIAL_BAR_LOADED__ ||
    document.getElementById(SOCIAL_BAR_SCRIPT_ID) ||
    document.querySelector(`script[src="${SOCIAL_BAR_SRC}"]`)
  ) {
    window.__GULFARO_ADSTERRA_SOCIAL_BAR_LOADED__ = true;
    setSocialBarVisibility(true);
    return;
  }

  const existingBodyChildren = new Set<Element>(Array.from(document.body.children));

  const script = document.createElement('script');
  script.id = SOCIAL_BAR_SCRIPT_ID;
  script.setAttribute('data-cfasync', 'false');
  script.src = SOCIAL_BAR_SRC;
  script.onload = () => {
    // Best-effort tag any new non-protected top-level DOM nodes created immediately by Social Bar
    setTimeout(() => {
      if (!document.body) return;
      for (const child of Array.from(document.body.children)) {
        if (!existingBodyChildren.has(child) && child instanceof HTMLElement && !isProtectedNode(child)) {
          if (matchesAdsterraSignature(child)) {
            child.setAttribute(SOCIAL_BAR_TAG_ATTR, 'true');
          } else {
            const style = window.getComputedStyle(child);
            if (style.position === 'fixed' && child.querySelector('iframe')) {
              child.setAttribute(SOCIAL_BAR_TAG_ATTR, 'true');
            }
          }
        }
      }
      if (!enabledRef.current) {
        setSocialBarVisibility(false);
      }
    }, 300);
  };
  document.body.appendChild(script);
  window.__GULFARO_ADSTERRA_SOCIAL_BAR_LOADED__ = true;
}

interface AdsterraGlobalScriptsProps {
  enabled: boolean;
}

const enabledStateRef = { current: false };

export function AdsterraGlobalScripts({ enabled }: AdsterraGlobalScriptsProps) {
  useEffect(() => {
    enabledStateRef.current = enabled;

    if (enabled) {
      injectPopunderOnce();
      injectSocialBarOnce(enabledStateRef);
      setSocialBarVisibility(true);
    } else {
      // Never inject on excluded routes; hide any previously created Social Bar elements safely.
      // Note: An already-executed Popunder script cannot reliably be unloaded during SPA navigation.
      setSocialBarVisibility(false);
    }

    return () => {
      // When unmounting (for example, navigating to isolated SuperAdminPortal), hide Social Bar elements.
      enabledStateRef.current = false;
      setSocialBarVisibility(false);
    };
  }, [enabled]);

  return null;
}
