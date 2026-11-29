'use dom';

import { useEffect, useState } from 'react';

function startupTheme() {
  try { return typeof window !== 'undefined' && localStorage.getItem('icm-theme') === 'dark' ? 'dark' : 'light'; }
  catch { return 'light'; }
}

function assetUrl(asset: unknown): string {
  if (typeof asset === 'string') return asset;
  if (asset && typeof asset === 'object') {
    if ('uri' in asset && typeof asset.uri === 'string') return asset.uri;
    if ('src' in asset && typeof asset.src === 'string') return asset.src;
    if ('default' in asset) return assetUrl(asset.default);
  }
  throw new Error('Bundled prototype asset has no usable URL');
}

const prototypeUrl = assetUrl(require('@/assets/prototype/icm-mobile-app.html'));
// Metro loads the bundled Lucide runtime as a text asset for offline icons.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const lucideUrl = assetUrl(require('@/assets/prototype/lucide.txt'));
// Metro needs static require calls so these text fallbacks are included in native bundles.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const fallbackTimetableUrl = assetUrl(require('@/assets/prototype/assets/content/fallback-timetable.txt'));
// eslint-disable-next-line @typescript-eslint/no-require-imports
const demoContentUrl = assetUrl(require('@/assets/prototype/assets/content/demo-content.txt'));
// Metro needs a static require for the bundled content asset.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const fallbackContentUrl = assetUrl(require('@/assets/prototype/assets/content/fallback-content.txt'));
const kaabaUrl = assetUrl(require('@/assets/prototype/assets/kaaba-compass-centered.png'));
const ramadanUrl = assetUrl(require('@/assets/prototype/assets/news/ramadan.png'));
const eidUrl = assetUrl(require('@/assets/prototype/assets/news/eid.png'));
const campUrl = assetUrl(require('@/assets/prototype/assets/news/camp.png'));
const jummahMosqueUrl = assetUrl(require('@/assets/prototype/assets/jummah-mosque.webp'));
const donateCornerUrl = assetUrl(require('@/assets/prototype/assets/donate-corner.png'));

type SafeArea = {
  top: number;
  right: number;
  bottom: number;
  left: number;
};

type QiblaReading = {
  latitude: number;
  longitude: number;
  heading: number | null;
  accuracy: number | null;
  locationLabel: string;
  status: 'idle' | 'starting' | 'live' | 'permission-denied' | 'unavailable';
  message: string;
};

type NotificationPreferences = {
  enabled: boolean;
  adhanEnabled: boolean;
  prayerLeadMinutes: number;
  jummahEnabled: boolean;
  jummahLeadMinutes: number;
  selectedPrayers: string[];
  selectedJummahShifts: string[];
  adhanSound: string;
};

type NotificationScheduleItem = {
  id: string;
  title: string;
  body: string;
  date: number;
  kind: 'prayer' | 'jummah';
  sound?: boolean;
};

type NotificationSyncResult = {
  granted: boolean;
  scheduledCount: number;
  message: string;
};

type ContentFetchResult = {
  ok: boolean;
  status: number;
  contentType: string;
  body: string;
};

declare global {
  interface Window {
    ICM_APP_CONFIG?: { cmsEndpoint?: string; allowInsecureLocal?: boolean; demoMode?: boolean };
    icmNativeQibla?: {
      start: () => Promise<QiblaReading>;
      read: () => Promise<QiblaReading>;
    };
    icmNativeNotifications?: {
      configure: (preferences: NotificationPreferences, items: NotificationScheduleItem[]) => Promise<NotificationSyncResult>;
      status: () => Promise<NotificationSyncResult>;
    };
    icmNativeContent?: {
      fetch: (url: string) => Promise<ContentFetchResult>;
    };
  }
}

function injectNativeShell(
  html: string,
  safeArea: SafeArea,
) {
  const nativeStyle = `<style id="icm-native-shell">:root{--safe-top:${safeArea.top}px;--safe-right:${safeArea.right}px;--safe-bottom:${safeArea.bottom}px;--safe-left:${safeArea.left}px}</style>`;
  return html
    .replace('<html lang="en">', '<html lang="en" data-icm-bootstrap>')
    .replace('class="phone" data-theme="light"', `class="phone" data-theme="${startupTheme()}"`)
    .replaceAll('assets/kaaba-compass-centered.png', kaabaUrl)
    .replaceAll('assets/news/ramadan.png', ramadanUrl)
    .replaceAll('assets/news/eid.png', eidUrl)
    .replaceAll('assets/news/camp.png', campUrl)
    .replaceAll('assets/jummah-mosque.webp', jummahMosqueUrl)
    .replaceAll('assets/donate-corner.png', donateCornerUrl)
    .replace('<script src="assets/content/fallback-timetable.js"></script>', '')
    .replace('<script src="assets/content/fallback-content.js"></script>', '')
    .replace('<script src="https://unpkg.com/lucide@latest/dist/umd/lucide.min.js"></script>', '')
    .replace('</head>', `${nativeStyle}</head>`);
}

async function fetchText(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Bundled app asset returned ${response.status}`);
  return response.text();
}

function installBundledScript(source: string) {
  const script = document.createElement('script');
  script.textContent = source;
  document.head.append(script);
  script.remove();
}

export default function IcmPrototype({
  dom: _dom,
  safeAreaTop,
  safeAreaRight,
  safeAreaBottom,
  safeAreaLeft,
  startQibla,
  getQiblaReading,
  configureNotifications,
  getNotificationStatus,
  fetchContent,
  cmsEndpoint,
  allowInsecureLocal,
}: {
  dom?: import('expo/dom').DOMProps;
  safeAreaTop: number;
  safeAreaRight: number;
  safeAreaBottom: number;
  safeAreaLeft: number;
  startQibla: () => Promise<QiblaReading>;
  getQiblaReading: () => Promise<QiblaReading>;
  configureNotifications: (preferences: NotificationPreferences, items: NotificationScheduleItem[]) => Promise<NotificationSyncResult>;
  getNotificationStatus: () => Promise<NotificationSyncResult>;
  fetchContent: (url: string) => Promise<ContentFetchResult>;
  cmsEndpoint: string;
  allowInsecureLocal: boolean;
}) {
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    window.icmNativeQibla = {
      start: startQibla,
      read: getQiblaReading,
    };
    window.icmNativeNotifications = {
      configure: configureNotifications,
      status: getNotificationStatus,
    };
    window.icmNativeContent = { fetch: fetchContent };
    const demoMode = process.env.EXPO_PUBLIC_DEMO_MODE === '1'
      || (process.env.EXPO_OS === 'web' && new URLSearchParams(window.location.search).get('demo') === '1');
    window.ICM_APP_CONFIG = { cmsEndpoint, allowInsecureLocal, demoMode };

    // Start fetching the data immediately, but render the actual HTML layout as soon as it arrives.
    const icons = fetchText(lucideUrl);
    const content = Promise.all([
      fetchText(fallbackTimetableUrl),
      fetchText(fallbackContentUrl),
      demoMode ? fetchText(demoContentUrl) : Promise.resolve(''),
    ]);
    const assets = Promise.all([icons, content]);
    void assets.catch(() => {});
    let shellWritten = false;

    async function loadApp() {
      try {
        const html = await fetchText(prototypeUrl);
        if (cancelled) return;
        document.open();
        document.write(injectNativeShell(html, {
          top: safeAreaTop,
          right: safeAreaRight,
          bottom: safeAreaBottom,
          left: safeAreaLeft,
        }));
        document.close();
        shellWritten = true;

        if (document.readyState === 'loading') {
          await new Promise<void>(resolve => document.addEventListener('DOMContentLoaded', () => resolve(), { once: true }));
        }
        const iconSource = await icons;
        if (cancelled) return;
        installBundledScript(iconSource);
        document.dispatchEvent(new Event('icm-icons-ready'));
        const [, sources] = await assets;
        if (cancelled) return;
        installBundledScript(sources.join('\n;\n'));
        document.dispatchEvent(new Event('icm-assets-ready'));
      } catch (reason) {
        if (cancelled) return;
        const message = reason instanceof Error ? reason.message : 'Unable to load ICM Mobile';
        if (shellWritten) {
          const status = document.createElement('p');
          status.setAttribute('role', 'alert');
          status.textContent = message;
          document.body.replaceChildren(status);
        } else {
          setError(message);
        }
      }
    }
    void loadApp();

    return () => {
      cancelled = true;
      delete window.icmNativeQibla;
      delete window.icmNativeNotifications;
      delete window.icmNativeContent;
      delete window.ICM_APP_CONFIG;
    };
  }, [allowInsecureLocal, cmsEndpoint, configureNotifications, fetchContent, getNotificationStatus, getQiblaReading, safeAreaBottom, safeAreaLeft, safeAreaRight, safeAreaTop, startQibla]);

  if (error) {
    return <main style={{ padding: 24, fontFamily: 'system-ui', color: '#121827' }}>{error}</main>;
  }

  const dark = startupTheme() === 'dark';
  return <main aria-busy="true" aria-label="Loading ICM" style={{
    position: 'fixed', inset: 0, display: 'grid', placeItems: 'center',
    background: dark ? '#072b24' : '#fbfdfc', color: dark ? '#f6f1e7' : '#121827',
    font: '14px system-ui',
  }}>
    <span role="status">Loading ICM…</span>
  </main>;
}
