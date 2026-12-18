import JSZip from 'jszip';
import type { ManeuverIconType } from '../types/navigation';

// Import native HarmonyOS Watch + Android Companion source files directly so ZIP export stays in sync
import watchConfigJson from '../../huawei-gt3pro-watch/entry/src/main/config.json?raw';
import watchAppJs from '../../huawei-gt3pro-watch/entry/src/main/js/default/app.js?raw';
import watchIndexHml from '../../huawei-gt3pro-watch/entry/src/main/js/default/pages/index/index.hml?raw';
import watchIndexCss from '../../huawei-gt3pro-watch/entry/src/main/js/default/pages/index/index.css?raw';
import watchIndexJs from '../../huawei-gt3pro-watch/entry/src/main/js/default/pages/index/index.js?raw';
import watchWearEngineJs from '../../huawei-gt3pro-watch/entry/src/main/js/default/common/wearEngine.js?raw';

import androidSettingsGradle from '../../android-companion/settings.gradle.kts?raw';
import androidAppBuildGradle from '../../android-companion/app/build.gradle.kts?raw';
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
  const patchedMainActivity = androidMainActivityKt.replace(
    'https://YOUR_PUBLISHED_GT_NAV_PRO_URL',
    currentUrl,
  );
  return [
    {
      id: 'watch-js',
      label: 'Watch App (index.js)',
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
 * Generates and downloads a complete ZIP package containing:
 * 1) HarmonyOS Lite Wearable project for Huawei Watch GT 3 Pro (DevEco Studio)
 * 2) Android Companion project with Huawei Wear Engine SDK (Android Studio)
 * 3) Step-by-step Vietnamese setup guide
 */
export async function downloadNativeWatchKitZip(currentAppUrl: string): Promise<void> {
  const zip = new JSZip();

  const patchedMainActivity = androidMainActivityKt.replace(
    'https://YOUR_PUBLISHED_GT_NAV_PRO_URL',
    currentAppUrl,
  );

  // 1. Huawei Watch GT 3 Pro Lite Wearable Project
  zip.file('huawei-gt3pro-watch/entry/src/main/config.json', watchConfigJson);
  zip.file('huawei-gt3pro-watch/entry/src/main/js/default/app.js', watchAppJs);
  zip.file('huawei-gt3pro-watch/entry/src/main/js/default/pages/index/index.hml', watchIndexHml);
  zip.file('huawei-gt3pro-watch/entry/src/main/js/default/pages/index/index.css', watchIndexCss);
  zip.file('huawei-gt3pro-watch/entry/src/main/js/default/pages/index/index.js', watchIndexJs);
  zip.file('huawei-gt3pro-watch/entry/src/main/js/default/common/wearEngine.js', watchWearEngineJs);

  // 2. Android Companion Project with Huawei Wear Engine SDK
  zip.file('android-companion/settings.gradle.kts', androidSettingsGradle);
  zip.file('android-companion/app/build.gradle.kts', androidAppBuildGradle);
  zip.file('android-companion/app/src/main/AndroidManifest.xml', androidManifestXml);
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
