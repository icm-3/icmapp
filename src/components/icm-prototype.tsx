'use dom';

import { useEffect, useState } from 'react';

const startupStyles = `
  body { margin: 0; }
  .icm-startup { --bg: #fbfdfc; --surface: #fff; --line: #dce8e1; --shape: #e6efe9; --nav: #ebf6f0;
    min-height: 100dvh; background: var(--bg); color-scheme: light; }
  .icm-startup[data-theme=dark] { --bg: #072b24; --surface: #15443a; --line: #386052; --shape: #28564b; --nav: #3e5b51; color-scheme: dark; }
  .icm-startup * { box-sizing: border-box; }
  .icm-startup-content { width: min(100%, 430px); margin: auto; }
  .icm-startup-card { background: var(--surface); border: 1px solid var(--line); border-radius: 16px; }
  .icm-startup-hero { height: 217px; margin-bottom: 14px; padding: 20px; }
  .icm-startup-date { height: 52px; margin-bottom: 14px; padding: 0 16px; display: flex; align-items: center; justify-content: space-between; }
  .icm-startup-prayers { overflow: hidden; }
  .icm-startup-row { height: 52px; border-top: 1px solid var(--line); padding: 0 14px; display: grid;
    grid-template-columns: 1.5fr 1fr 1fr 32px; align-items: center; gap: 12px; }
  .icm-startup-row:first-child { height: 44px; border-top: 0; }
  .icm-startup-shape { height: 12px; border-radius: 4px; background: var(--shape); }
  .icm-startup-hero .icm-startup-shape { margin-bottom: 14px; }
  .icm-startup-nav { position: fixed; width: min(calc(100% - 24px), 406px); left: 50%; transform: translateX(-50%);
    height: 66px; padding: 0 10px; display: grid; grid-template-columns: repeat(5, 1fr); place-items: center;
    border: 1px solid var(--line); border-radius: 999px; background: var(--nav); }
  @media (max-width: 350px) { .icm-startup-nav { width: calc(100% - 16px); } }
`;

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
const donateRosetteUrl = assetUrl(require('@/assets/prototype/assets/donate-rosette.svg'));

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
  lucideSource: string,
  fallbackTimetableSource: string,
  fallbackContentSource: string,
) {
  const nativeStyle = `<style id="icm-native-shell">:root{--safe-top:${safeArea.top}px;--safe-right:${safeArea.right}px;--safe-bottom:${safeArea.bottom}px;--safe-left:${safeArea.left}px}</style>`;
  const lucideBlobUrl = URL.createObjectURL(new Blob([lucideSource], { type: 'text/javascript' }));
  const bundledLucide = `<script src="${lucideBlobUrl}"></script>`;
  // iOS WebView does not reliably execute Metro text assets referenced as script URLs.
  // Inline the two trusted, bundled fallback sources so app startup is deterministic.
  const bundledTimetable = `<script>${fallbackTimetableSource}</script>`;
  const bundledContent = `<script>${fallbackContentSource}</script>`;

  return html
    .replaceAll('assets/kaaba-compass-centered.png', kaabaUrl)
    .replaceAll('assets/news/ramadan.png', ramadanUrl)
    .replaceAll('assets/news/eid.png', eidUrl)
    .replaceAll('assets/news/camp.png', campUrl)
    .replaceAll('assets/jummah-mosque.webp', jummahMosqueUrl)
    .replaceAll('assets/donate-rosette.svg', donateRosetteUrl)
    .replace('<script src="assets/content/fallback-timetable.js"></script>', bundledTimetable)
    .replace('<script src="assets/content/fallback-content.js"></script>', bundledContent)
    .replace('<script src="https://unpkg.com/lucide@latest/dist/umd/lucide.min.js"></script>', bundledLucide)
    .replace('</head>', `${nativeStyle}</head>`);
}

async function fetchText(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Bundled app asset returned ${response.status}`);
  return response.text();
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
    const demoMode = process.env.EXPO_PUBLIC_DEMO_MODE === '1';
    window.ICM_APP_CONFIG = { cmsEndpoint, allowInsecureLocal, demoMode };

    Promise.all([
      fetchText(prototypeUrl),
      fetchText(lucideUrl),
      fetchText(fallbackTimetableUrl),
      fetchText(fallbackContentUrl),
      demoMode ? fetchText(demoContentUrl) : Promise.resolve(''),
    ])
      .then(([html, lucideSource, fallbackTimetableSource, fallbackContentSource, demoContentSource]) => {
        if (cancelled) return;
        document.open();
        document.write(injectNativeShell(html, {
          top: safeAreaTop,
          right: safeAreaRight,
          bottom: safeAreaBottom,
          left: safeAreaLeft,
        }, lucideSource, fallbackTimetableSource, fallbackContentSource + (demoMode ? "\n" + demoContentSource : "")));
        document.close();
      })
      .catch((reason: unknown) => {
        if (!cancelled) setError(reason instanceof Error ? reason.message : 'Unable to load ICM Mobile');
      });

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

  return <main className="icm-startup" data-theme={startupTheme()} aria-busy="true" aria-label="Loading ICM">
    <div className="icm-startup-content" style={{ padding: `${18 + safeAreaTop}px ${16 + safeAreaRight}px ${safeAreaBottom}px ${16 + safeAreaLeft}px` }} aria-hidden="true">
      <div className="icm-startup-card icm-startup-hero">
        <div className="icm-startup-shape" style={{ width: 104 }} />
        <div className="icm-startup-shape" style={{ width: 145, height: 32 }} />
        <div className="icm-startup-shape" style={{ width: '100%', height: 5, marginTop: 49 }} />
        <div className="icm-startup-shape" style={{ width: '58%' }} />
      </div>
      <div className="icm-startup-card icm-startup-date">
        <div className="icm-startup-shape" style={{ width: 12 }} />
        <div className="icm-startup-shape" style={{ width: '46%' }} />
        <div className="icm-startup-shape" style={{ width: 12 }} />
      </div>
      <div className="icm-startup-card icm-startup-prayers">
        {Array.from({ length: 7 }, (_, index) => <div className="icm-startup-row" key={index}>
          <div className="icm-startup-shape" style={{ width: '80%' }} />
          <div className="icm-startup-shape" />
          <div className="icm-startup-shape" />
          {index > 0 && <div className="icm-startup-shape" style={{ height: 28, borderRadius: 10 }} />}
        </div>)}
      </div>
      <div className="icm-startup-nav" style={{ bottom: 6 + safeAreaBottom }}>
        {Array.from({ length: 5 }, (_, index) => <div className="icm-startup-shape" key={index} style={{ width: 26, height: 26, borderRadius: 10 }} />)}
      </div>
    </div>
    <style>{startupStyles}</style>
  </main>;
}
