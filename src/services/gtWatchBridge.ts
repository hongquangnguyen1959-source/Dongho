import JSZip from 'jszip';
import type { LatLng, ManeuverIconType } from '../types/navigation';

// Import complete HarmonyOS Watch + Android Companion source files so ZIP export is 100% synced
import watchRootBuildGradle from '../../huawei-gt3pro-watch/build.gradle?raw';
import watchSettingsGradle from '../../huawei-gt3pro-watch/settings.gradle?raw';
import watchEntryBuildGradle from '../../huawei-gt3pro-watch/entry/build.gradle?raw';
import watchStringJson from '../../huawei-gt3pro-watch/entry/src/main/resources/base/element/string.json?raw';
import watchConfigJson from '../../huawei-gt3pro-watch/entry/src/main/config.json?raw';
import watchAppJs from '../../huawei-gt3pro-watch/entry/src/main/js/default/app.js?raw';
import watchIndexHml from '../../huawei-gt3pro-watch/entry/src/main/js/default/pages/index/index.hml?raw';
import watchIndexCss from '../../huawei-gt3pro-watch/entry/src/main/js/default/pages/index/index.css?raw';
import watchIndexJs from '../../huawei-gt3pro-watch/entry/src/main/js/default/pages/index/index.js?raw';
import watchWearEngineJs from '../../huawei-gt3pro-watch/entry/src/main/js/default/common/wearEngine.js?raw';

import androidRootBuildGradle from '../../android-companion/build.gradle.kts?raw';
import androidGradleProps from '../../android-companion/gradle.properties?raw';
import androidSettingsGradle from '../../android-companion/settings.gradle.kts?raw';
import androidAppBuildGradle from '../../android-companion/app/build.gradle.kts?raw';
import androidProguard from '../../android-companion/app/proguard-rules.pro?raw';
import androidStringsXml from '../../android-companion/app/src/main/res/values/strings.xml?raw';
import androidManifestXml from '../../android-companion/app/src/main/AndroidManifest.xml?raw';
import androidBridgeKt from '../../android-companion/app/src/main/java/com/gtnavpro/companion/GtWatchBridge.kt?raw';
import androidServiceKt from '../../android-companion/app/src/main/java/com/gtnavpro/companion/NavigationForegroundService.kt?raw';
import androidMainActivityKt from '../../android-companion/app/src/main/java/com/gtnavpro/companion/MainActivity.kt?raw';
import setupGuideMd from '../../HUONG_DAN_CAI_DAT.md?raw';

export interface WatchTurnPacket {
  type: 'nav_update';
  icon: ManeuverIconType;
  distanceText: string;
  streetName: string;
  nextTurn: string;
  remainingDuration: string;
  remainingDistance: string;
  etaClock: string;
  progress: number;
  headingDeg?: number;
  /** Compact heading-up street route polyline in normalized [-100..100] coordinates for GT 3 Pro canvas */
  miniMap?: [number, number][];
  haptic?: 'right' | 'left' | 'arrive' | 'start';
  hapticId?: number;
}

export interface NativeBridgeStatus {
  isNativeHost: boolean;
  connected: boolean;
  deviceName: string | null;
  message: string;
}

interface AndroidGtWatchBridge {
  isNativeBridgeAvailable: () => boolean;
  connectWatch: () => void;
  sendTurnPacket: (jsonPayload: string) => void;
  stopNavigation: () => void;
  speakVietnamese?: (text: string) => void;
}

declare global {
  interface Window {
    GtWatchBridge?: AndroidGtWatchBridge;
    __onGtWatchEvent?: (payload: {
      event: string;
      detail?: {
        connected?: boolean;
        deviceName?: string;
        message?: string;
        ok?: boolean;
        code?: number;
        raw?: string;
      };
    }) => void;
  }
}

/**
 * Projects the upcoming ~400m of the active route polyline into a compact,
 * heading-up integer coordinate list (`[-100..100]`) optimized for fast
 * Bluetooth P2P streaming to Huawei Watch GT 3 Pro's 466x466 circular canvas.
 */
export function buildWatchMiniMapPoints(
  polyline: LatLng[],
  userPos: LatLng,
  headingDeg: number,
  startIndex: number,
  rangeMeters = 360,
): [number, number][] {
  if (!polyline || polyline.length < 2) return [];

  const cosLat = Math.cos((userPos.lat * Math.PI) / 180);
  const metersPerDegLat = 111320;
  const metersPerDegLng = 111320 * cosLat;
  const rad = (headingDeg * Math.PI) / 180;
  const cosH = Math.cos(rad);
  const sinH = Math.sin(rad);

  const rawPoints: [number, number][] = [[0, 0]];
  const fromIdx = Math.max(0, startIndex);

  for (let i = fromIdx; i < polyline.length; i++) {
    const p = polyline[i];
    const eastM = (p.lng - userPos.lng) * metersPerDegLng;
    const northM = (p.lat - userPos.lat) * metersPerDegLat;

    // Rotate so heading points straight up (-Y on 2D canvas)
    const rightM = eastM * cosH - northM * sinH;
    const forwardM = eastM * sinH + northM * cosH;

    const nx = Math.round(Math.max(-100, Math.min(100, (rightM / rangeMeters) * 100)));
    const ny = Math.round(Math.max(-100, Math.min(100, (-forwardM / rangeMeters) * 100)));

    const prev = rawPoints[rawPoints.length - 1];
    if (Math.hypot(nx - prev[0], ny - prev[1]) >= 6) {
      rawPoints.push([nx, ny]);
    }
    if (rawPoints.length >= 16 || Math.hypot(eastM, northM) > rangeMeters * 1.15) {
      break;
    }
  }

  return rawPoints;
}

export function isRunningInsideAndroidCompanion(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return Boolean(window.GtWatchBridge?.isNativeBridgeAvailable?.());
  } catch {
    return false;
  }
}

export function requestNativeWatchConnection(): boolean {
  if (typeof window === 'undefined' || !window.GtWatchBridge) return false;
  window.GtWatchBridge.connectWatch();
  return true;
}

export function pushTurnPacketToNativeWatch(packet: WatchTurnPacket): boolean {
  if (typeof window === 'undefined' || !window.GtWatchBridge) return false;
  try {
    window.GtWatchBridge.sendTurnPacket(JSON.stringify(packet));
    return true;
  } catch {
    return false;
  }
}

export function pushStopToNativeWatch(): boolean {
  if (typeof window === 'undefined' || !window.GtWatchBridge) return false;
  try {
    window.GtWatchBridge.stopNavigation();
    return true;
  } catch {
    return false;
  }
}

export function speakViaNativeAndroid(text: string): boolean {
  if (typeof window === 'undefined' || !window.GtWatchBridge?.speakVietnamese) {
    return false;
  }
  try {
    window.GtWatchBridge.speakVietnamese(text);
    return true;
  } catch {
    return false;
  }
}

export function subscribeNativeWatchEvents(
  onStatus: (status: Partial<NativeBridgeStatus>) => void,
): () => void {
  if (typeof window === 'undefined') return () => {};
  window.__onGtWatchEvent = (payload) => {
    if (payload.event === 'status' && payload.detail) {
      onStatus({
        connected: Boolean(payload.detail.connected),
        deviceName: payload.detail.deviceName ?? null,
        message: payload.detail.message ?? '',
      });
    }
  };
  return () => {
    delete window.__onGtWatchEvent;
  };
}

export interface ExportPreviewFile {
  id: string;
  label: string;
  path: string;
  content: string;
}

export function getKeyNativePreviewFiles(currentUrl: string): ExportPreviewFile[] {
  const targetUrl =
    currentUrl.includes('localhost') || currentUrl.includes('127.0.0.1')
      ? 'https://dongho-zeta.vercel.app'
      : currentUrl;
  const patchedMainActivity = androidMainActivityKt.replace(
    'https://dongho-zeta.vercel.app',
    targetUrl,
  );
  return [
    {
      id: 'watch-js',
      label: 'Watch Mini-Map (index.js)',
      path: 'huawei-gt3pro-watch/entry/src/main/js/default/pages/index/index.js',
      content: watchIndexJs,
    },
    {
      id: 'android-bridge',
      label: 'Android Wear Engine (GtWatchBridge.kt)',
      path: 'android-companion/app/src/main/java/com/gtnavpro/companion/GtWatchBridge.kt',
      content: androidBridgeKt,
    },
    {
      id: 'android-main',
      label: 'Android MainActivity.kt',
      path: 'android-companion/app/src/main/java/com/gtnavpro/companion/MainActivity.kt',
      content: patchedMainActivity,
    },
    {
      id: 'guide',
      label: 'Hướng dẫn cài đặt',
      path: 'HUONG_DAN_CAI_DAT.md',
      content: setupGuideMd,
    },
  ];
}

/**
 * Generates and downloads a complete, ready-to-open ZIP package containing:
 * 1) Full HarmonyOS Lite Wearable project for Huawei Watch GT 3 Pro (DevEco Studio, with icon & gradle)
 * 2) Full Android Companion project with Huawei Wear Engine SDK + background Vietnamese TTS (Android Studio)
 * 3) Step-by-step Vietnamese build & pairing guide
 */
export async function downloadNativeWatchKitZip(currentAppUrl: string): Promise<void> {
  const zip = new JSZip();

  const targetUrl =
    currentAppUrl.includes('localhost') || currentAppUrl.includes('127.0.0.1')
      ? 'https://dongho-zeta.vercel.app'
      : currentAppUrl;

  const patchedMainActivity = androidMainActivityKt.replace(
    'https://dongho-zeta.vercel.app',
    targetUrl,
  );

  // 1. Complete Huawei Watch GT 3 Pro Lite Wearable Project (DevEco Studio)
  zip.file('huawei-gt3pro-watch/build.gradle', watchRootBuildGradle);
  zip.file('huawei-gt3pro-watch/settings.gradle', watchSettingsGradle);
  zip.file('huawei-gt3pro-watch/entry/build.gradle', watchEntryBuildGradle);
  zip.file('huawei-gt3pro-watch/entry/src/main/config.json', watchConfigJson);
  zip.file(
    'huawei-gt3pro-watch/entry/src/main/resources/base/element/string.json',
    watchStringJson,
  );
  zip.file('huawei-gt3pro-watch/entry/src/main/js/default/app.js', watchAppJs);
  zip.file(
    'huawei-gt3pro-watch/entry/src/main/js/default/pages/index/index.hml',
    watchIndexHml,
  );
  zip.file(
    'huawei-gt3pro-watch/entry/src/main/js/default/pages/index/index.css',
    watchIndexCss,
  );
  zip.file(
    'huawei-gt3pro-watch/entry/src/main/js/default/pages/index/index.js',
    watchIndexJs,
  );
  zip.file(
    'huawei-gt3pro-watch/entry/src/main/js/default/common/wearEngine.js',
    watchWearEngineJs,
  );

  // Include actual binary icon.png for DevEco Studio `$media:icon`
  try {
    const iconResp = await fetch('/pwa-192x192.png');
    if (iconResp.ok) {
      const iconBuf = await iconResp.arrayBuffer();
      zip.file(
        'huawei-gt3pro-watch/entry/src/main/resources/base/media/icon.png',
        iconBuf,
      );
    }
  } catch {
    // Non-blocking if icon fetch fails offline
  }

  // 2. Complete Android Companion Project (Android Studio)
  zip.file('android-companion/build.gradle.kts', androidRootBuildGradle);
  zip.file('android-companion/gradle.properties', androidGradleProps);
  zip.file('android-companion/settings.gradle.kts', androidSettingsGradle);
  zip.file('android-companion/app/build.gradle.kts', androidAppBuildGradle);
  zip.file('android-companion/app/proguard-rules.pro', androidProguard);
  zip.file(
    'android-companion/app/src/main/res/values/strings.xml',
    androidStringsXml,
  );
  zip.file(
    'android-companion/app/src/main/AndroidManifest.xml',
    androidManifestXml,
  );
  zip.file(
    'android-companion/app/src/main/java/com/gtnavpro/companion/GtWatchBridge.kt',
    androidBridgeKt,
  );
  zip.file(
    'android-companion/app/src/main/java/com/gtnavpro/companion/NavigationForegroundService.kt',
    androidServiceKt,
  );
  zip.file(
    'android-companion/app/src/main/java/com/gtnavpro/companion/MainActivity.kt',
    patchedMainActivity,
  );

  // 3. Setup Guide
  zip.file('HUONG_DAN_CAI_DAT.md', setupGuideMd);

  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'GT-Nav-Pro-Huawei-GT3Pro-Kit.zip';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
