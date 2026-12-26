import React, { useEffect, useRef, useState } from 'react';

const NATIVE_BANNER_SRC = 'https://bauval.org/21/a19585ec845296c2778ea61a8bc929fa';
const NATIVE_BANNER_CONTAINER_ID = 'container-a19585ec845296c2778ea61a8bc929fa';
const NATIVE_BANNER_SCRIPT_ID = 'adsterra-native-banner-script';

interface AdsterraNativeBannerProps {
  variant?: 'card' | 'compact';
  className?: string;
}

export const AdsterraNativeBanner: React.FC<AdsterraNativeBannerProps> = ({
  variant = 'card',
  className = ''
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    const container = containerRef.current;
    if (!host || !container || typeof document === 'undefined') return;

    // Reset container content and remove any stale Native Banner script before re-mounting on SPA navigation
    container.innerHTML = '';
    const existingScripts = document.querySelectorAll(
      `#${NATIVE_BANNER_SCRIPT_ID}, script[src="${NATIVE_BANNER_SRC}"]`
    );
    existingScripts.forEach(node => node.remove());

    // Prevent duplicate containers with the same required Adsterra ID
    const otherContainer = Array.from(
      document.querySelectorAll(`[id="${NATIVE_BANNER_CONTAINER_ID}"]`)
    ).find(el => el !== container);
    if (otherContainer) {
      return;
    }

    setFailed(false);

    const script = document.createElement('script');
    script.id = NATIVE_BANNER_SCRIPT_ID;
    script.async = true;
    script.setAttribute('fetchpriority', 'high');
    script.setAttribute('data-cfasync', 'false');
    script.src = NATIVE_BANNER_SRC;
    script.onerror = () => {
      setFailed(true);
    };

    host.insertBefore(script, container);

    return () => {
      script.remove();
      if (container) {
        container.innerHTML = '';
      }
    };
  }, []);

  if (failed) {
    return null;
  }

  const wrapperClass =
    variant === 'compact'
      ? `px-4 py-3 bg-slate-50/70 ${className}`
      : `bg-white rounded-xl border border-slate-200 px-4 py-3 shadow-xs ${className}`;

  return (
    <aside
      aria-label="Sponsored advertisement"
      className={`${wrapperClass} w-full max-w-full overflow-hidden`}
    >
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 select-none">
          Advertisement
        </span>
      </div>
      <div ref={hostRef} className="w-full overflow-x-auto">
        <div
          ref={containerRef}
          id={NATIVE_BANNER_CONTAINER_ID}
          className="w-full min-w-0"
        />
      </div>
    </aside>
  );
};
