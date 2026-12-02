export type AdsterraViewportVariant = 'desktop' | 'mobile';

export interface AdsterraBannerUnitConfig {
  key: string;
  format: 'iframe';
  height: number;
  width: number;
  params: Record<string, never>;
  scriptUrl: string;
}

export interface AdsterraEmbedPlacementConfig {
  enabled: boolean;
  /**
   * Paste your exact Adsterra Native Banner or Standard Banner HTML code here
   * without modifying its publisher key, script URL, attributes, or container ID.
   */
  rawEmbedHtml: string;
  /**
   * Optional viewport-specific overrides (leave empty to use rawEmbedHtml on all screens).
   */
  desktopRawEmbedHtml: string;
  mobileRawEmbedHtml: string;
}

/**
 * Existing Homepage Leaderboard Placement (above "Latest Job Opportunities Across the GCC").
 * Preserved untouched with approved Desktop (728x90) and Mobile (320x50) Adsterra codes.
 */
export const HOMEPAGE_ADSTERRA_BANNERS: Record<AdsterraViewportVariant, AdsterraBannerUnitConfig> = {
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

/**
 * ============================================================================
 * JOB DETAILS PAGE PLACEMENT (Between Job Overview & Position Details)
 * ============================================================================
 * Insert your exact Adsterra Native Banner or Standard Banner ad code inside
 * `rawEmbedHtml` below (between the backticks) without modifying its contents.
 *
 * Example A — Adsterra Native Banner:
 *   rawEmbedHtml: `
 *     <script async="async" data-cfasync="false" src="https://.../invoke.js"></script>
 *     <div id="container-..."></div>
 *   `,
 *
 * Example B — Adsterra Standard Banner:
 *   rawEmbedHtml: `
 *     <script>
 *       atOptions = {
 *         'key' : '...',
 *         'format' : 'iframe',
 *         'height' : 90,
 *         'width' : 728,
 *         'params' : {}
 *       };
 *     </script>
 *     <script data-cfasync="false" src="https://..."></script>
 *   `,
 *
 * While empty, no fake ad scripts or extra blank space are rendered.
 * ============================================================================
 */
export const JOB_DETAIL_ADSTERRA_PLACEMENT: AdsterraEmbedPlacementConfig = {
  enabled: true,
  rawEmbedHtml: ``,
  desktopRawEmbedHtml: ``,
  mobileRawEmbedHtml: ``
};

export interface AdsterraPopunderConfig {
  enabled: boolean;
  scriptUrl: string;
  dataCfasync: 'false';
}

/**
 * ============================================================================
 * ADSTERRA POPUNDER SCRIPT (Public Pages Only)
 * ============================================================================
 * Kept completely separate from banner placements and global `atOptions`.
 * Initialized once on public pages; excluded from Super Admin, auth, and
 * account-management routes.
 * ============================================================================
 */
export const ADSTERRA_POPUNDER_CONFIG: AdsterraPopunderConfig = {
  enabled: true,
  scriptUrl: 'https://abscloud.org/1/03142ef62bb63054bd988e69c2e19502',
  dataCfasync: 'false'
};

export interface AdsterraNativeBannerConfig {
  enabled: boolean;
  scriptUrl: string;
  containerId: string;
  dataCfasync: 'false';
  fetchPriority: 'high';
}

/**
 * ============================================================================
 * ADSTERRA NATIVE BANNER (Public Job Listings, Category/Country & Job Detail)
 * ============================================================================
 * Loaded globally once via a single <script> tag while reusing the exact
 * `container-a19585ec845296c2778ea61a8bc929fa` DOM host across SPA routes.
 * ============================================================================
 */
export const ADSTERRA_NATIVE_BANNER_CONFIG: AdsterraNativeBannerConfig = {
  enabled: true,
  scriptUrl: 'https://bauval.org/21/a19585ec845296c2778ea61a8bc929fa',
  containerId: 'container-a19585ec845296c2778ea61a8bc929fa',
  dataCfasync: 'false',
  fetchPriority: 'high'
};


