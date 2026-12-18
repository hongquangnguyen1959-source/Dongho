import type { ManeuverIconType } from '../types/navigation';
import type { WatchTurnPacket } from './gtWatchBridge';

export type WatchNotifPermission =
  | 'granted'
  | 'denied'
  | 'default'
  | 'unsupported';

const ARROW_SYMBOL_MAP: Record<ManeuverIconType, string> = {
  straight: '↑',
  depart: '↑',
  merge: '↑',
  left: '↰',
  'sharp-left': '⮠',
  'slight-left': '↖',
  right: '↱',
  'sharp-right': '⮡',
  'slight-right': '↗',
  uturn: '↶',
  roundabout: '↺',
  arrive: '🏁',
};

export function getWatchNotificationPermission(): WatchNotifPermission {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestWatchNotificationPermission(): Promise<WatchNotifPermission> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return 'denied';
  }
}

/**
 * Sends a clean, glanceable turn-by-turn System Notification via the PWA Service Worker.
 * When Huawei Health has Notifications enabled for GT Nav Pro / Chrome on Android,
 * Huawei Health immediately mirrors this notification + wrist vibration onto Huawei Watch GT 3 Pro.
 */
export async function pushTurnNotificationToWatch(
  packet: WatchTurnPacket,
): Promise<boolean> {
  if (getWatchNotificationPermission() !== 'granted') return false;

  const arrow = ARROW_SYMBOL_MAP[packet.icon] ?? '↑';
  const title =
    packet.icon === 'arrive'
      ? `🏁 Đã đến nơi · ${packet.streetName}`
      : `${arrow} ${packet.distanceText} · ${packet.streetName}`;

  const bodyParts = [
    packet.nextTurn ? `Sau đó: ${packet.nextTurn}` : null,
    packet.remainingDuration && packet.remainingDistance
      ? `Còn ${packet.remainingDuration} (${packet.remainingDistance}) · Đến ${packet.etaClock}`
      : null,
  ].filter(Boolean);

  const body = bodyParts.join('\n') || 'Đang dẫn đường · GT Nav Pro';

  const options: NotificationOptions & { renotify?: boolean; vibrate?: number[] } = {
    body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: 'gt-nav-pro-turn',
    renotify: true,
    silent: false,
    vibrate:
      packet.haptic === 'left'
        ? [80, 60, 80]
        : packet.haptic === 'arrive'
          ? [100, 60, 100, 60, 160]
          : [110],
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, options);
        return true;
      }
    }
    new Notification(title, options);
    return true;
  } catch {
    try {
      new Notification(title, { body, icon: '/pwa-192x192.png', tag: 'gt-nav-pro-turn' });
      return true;
    } catch {
      return false;
    }
  }
}

export async function sendTestWatchNotification(): Promise<boolean> {
  return pushTurnNotificationToWatch({
    type: 'nav_update',
    icon: 'right',
    distanceText: '120 m',
    streetName: 'Rẽ phải vào Đường Lê Lợi',
    nextTurn: 'Đi thẳng 300 m',
    remainingDuration: '4 phút',
    remainingDistance: '950 m',
    etaClock: new Date(Date.now() + 4 * 60 * 1000).toLocaleTimeString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }),
    progress: 0.35,
    haptic: 'right',
    hapticId: Date.now(),
  });
}

export function isWebBluetoothSupported(): boolean {
  if (typeof navigator === 'undefined') return false;
  return 'bluetooth' in navigator;
}

/**
 * Discovers a nearby Huawei Watch GT 3 Pro over Web Bluetooth (Android Chrome / Edge).
 */
export async function scanHuaweiWatchBluetooth(): Promise<{
  ok: boolean;
  deviceName?: string;
  message: string;
}> {
  if (!isWebBluetoothSupported()) {
    return {
      ok: false,
      message:
        'Trình duyệt hiện tại không hỗ trợ quét Bluetooth trực tiếp (hãy mở bằng Chrome trên Android).',
    };
  }

  try {
    const bt = (
      navigator as unknown as {
        bluetooth: {
          requestDevice: (options: Record<string, unknown>) => Promise<{
            name?: string;
            id: string;
          }>;
        };
      }
    ).bluetooth;

    const device = await bt.requestDevice({
      filters: [
        { namePrefix: 'HUAWEI' },
        { namePrefix: 'WATCH GT' },
        { namePrefix: 'GT 3' },
      ],
      optionalServices: ['battery_service', 'device_information'],
    });

    const label = device.name || 'Huawei Watch GT 3 Pro';
    return {
      ok: true,
      deviceName: label,
      message: `Đã tìm thấy ${label}. Bật Đồng bộ thông báo Huawei Health để nhận ngã rẽ ngay lập tức.`,
    };
  } catch (err) {
    if (err instanceof Error && err.name === 'NotFoundError') {
      return {
        ok: false,
        message: 'Đã hủy chọn thiết bị hoặc chưa thấy đồng hồ ở gần.',
      };
    }
    return {
      ok: false,
      message:
        'Không thể quét Bluetooth trong cửa sổ nhúng. Hãy cài app về máy hoặc mở trực tiếp trên Chrome Android.',
    };
  }
}

/** Keep phone screen awake during live navigation using Screen Wake Lock API. */
export async function acquireNavigationWakeLock(): Promise<(() => void) | null> {
  if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) {
    return null;
  }
  try {
    const wl = (
      navigator as unknown as {
        wakeLock: {
          request: (type: 'screen') => Promise<{ release: () => Promise<void> }>;
        };
      }
    ).wakeLock;
    const sentinel = await wl.request('screen');
    return () => {
      sentinel.release().catch(() => {});
    };
  } catch {
    return null;
  }
}
