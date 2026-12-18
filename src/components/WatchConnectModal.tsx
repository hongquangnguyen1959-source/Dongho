import { useMemo, useState } from 'react';
import {
  Bell,
  BellRing,
  Bluetooth,
  Check,
  Code2,
  Copy,
  Download,
  Smartphone,
  Watch,
  X,
} from 'lucide-react';
import {
  downloadNativeWatchKitZip,
  getKeyNativePreviewFiles,
  type NativeBridgeStatus,
  type WatchTurnPacket,
} from '../services/gtWatchBridge';
import {
  scanHuaweiWatchBluetooth,
  sendTestWatchNotification,
  type WatchNotifPermission,
} from '../services/watchSyncService';
import { PWAInstallButton } from './PWAInstallButton';

interface WatchConnectModalProps {
  open: boolean;
  onClose: () => void;
  bridgeStatus: NativeBridgeStatus;
  onConnectNativeWatch: () => void;
  latestPacket: WatchTurnPacket | null;
  watchMirrorEnabled: boolean;
  notifPermission: WatchNotifPermission;
  onToggleWatchMirror: () => Promise<void>;
  detectedBluetoothWatch: string | null;
  onBluetoothWatchDetected: (name: string) => void;
}

type ModalTab = 'quick' | 'native';

export function WatchConnectModal({
  open,
  onClose,
  bridgeStatus,
  onConnectNativeWatch,
  latestPacket,
  watchMirrorEnabled,
  notifPermission,
  onToggleWatchMirror,
  detectedBluetoothWatch,
  onBluetoothWatchDetected,
}: WatchConnectModalProps) {
  const [tab, setTab] = useState<ModalTab>('quick');
  const [isDownloading, setIsDownloading] = useState(false);
  const [selectedFileId, setSelectedFileId] = useState('watch-js');
  const [copied, setCopied] = useState(false);

  const [testNotifFeedback, setTestNotifFeedback] = useState<string | null>(
    null,
  );
  const [isScanningBt, setIsScanningBt] = useState(false);
  const [btFeedback, setBtFeedback] = useState<string | null>(null);

  const currentUrl =
    typeof window !== 'undefined' ? window.location.origin : 'https://your-app-url';

  const previewFiles = useMemo(
    () => getKeyNativePreviewFiles(currentUrl),
    [currentUrl],
  );

  const activeFile =
    previewFiles.find((f) => f.id === selectedFileId) ?? previewFiles[0];

  if (!open) return null;

  const handleDownloadZip = async () => {
    setIsDownloading(true);
    try {
      await downloadNativeWatchKitZip(currentUrl);
    } finally {
      setIsDownloading(false);
    }
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard restriction
    }
  };

  const handleTestNotification = async () => {
    if (notifPermission !== 'granted') {
      await onToggleWatchMirror();
    }
    const ok = await sendTestWatchNotification();
    setTestNotifFeedback(
      ok
        ? 'Đã gửi lệnh “↱ 120 m · Rẽ phải”. Kiểm tra thông báo trên Huawei Watch GT 3 Pro!'
        : 'Chưa cấp quyền Thông báo hoặc trình duyệt đang chặn thông báo trong khung xem trước.',
    );
  };

  const handleScanBluetooth = async () => {
    setIsScanningBt(true);
    setBtFeedback(null);
    try {
      const res = await scanHuaweiWatchBluetooth();
      setBtFeedback(res.message);
      if (res.ok && res.deviceName) {
        onBluetoothWatchDetected(res.deviceName);
      }
    } finally {
      setIsScanningBt(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gt-connect-title"
    >
      <div className="w-full max-w-3xl max-h-[90vh] bg-[#101318] border border-white/12 rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-6 pt-5 pb-3 border-b border-white/[0.08] space-y-4 shrink-0">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2
                id="gt-connect-title"
                className="font-display text-lg font-bold text-white"
              >
                Tải app về máy &amp; Kết nối Huawei Watch GT 3 Pro
              </h2>
              <p className="text-xs text-neutral-400 mt-0.5">
                Cài trực tiếp lên điện thoại để đẩy chỉ đường sang GT 3 Pro ngay lập tức
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-neutral-300 flex items-center justify-center transition-colors shrink-0"
              aria-label="Đóng hộp thoại"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Clean segmented mode tabs */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#090B0E] border border-white/[0.06]">
            <button
              type="button"
              onClick={() => setTab('quick')}
              className={`h-9 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors ${
                tab === 'quick'
                  ? 'bg-white/[0.12] text-white'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              <Watch className="w-3.5 h-3.5 text-emerald-400" />
              <span>Dùng ngay trên điện thoại + GT 3 Pro</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('native')}
              className={`h-9 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors ${
                tab === 'native'
                  ? 'bg-white/[0.12] text-white'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              <Code2 className="w-3.5 h-3.5 text-sky-400" />
              <span>Bộ mã nguồn Native (.hap + APK)</span>
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto panel-scroll p-6 space-y-5">
          {tab === 'quick' ? (
            <>
              {/* Step 1: Install PWA onto Phone */}
              <div className="p-4 rounded-2xl bg-[#090B0E] border border-white/[0.08] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-white">
                    <Smartphone className="w-4 h-4 text-emerald-400" />
                    <span>01. Tải ứng dụng GT Nav Pro về điện thoại</span>
                  </div>
                </div>
                <p className="text-xs text-neutral-400 leading-relaxed">
                  Cài trực tiếp dưới dạng ứng dụng độc lập (PWA) lên màn hình chính Android/iPhone, chạy toàn màn hình, giữ sáng khi dẫn đường và lưu sẵn bản đồ ngoại tuyến.
                </p>
                <PWAInstallButton variant="card" />
              </div>

              {/* Step 2: Huawei Health Watch Notification Mirroring */}
              <div className="p-4 rounded-2xl bg-[#090B0E] border border-emerald-500/25 space-y-3.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-sm font-semibold text-white">
                    <BellRing className="w-4 h-4 text-emerald-400" />
                    <span>02. Đẩy ngã rẽ sang Huawei Watch GT 3 Pro</span>
                  </div>
                  <span
                    className={`text-xs font-semibold ${
                      watchMirrorEnabled && notifPermission === 'granted'
                        ? 'text-emerald-400'
                        : 'text-neutral-400'
                    }`}
                  >
                    {watchMirrorEnabled && notifPermission === 'granted'
                      ? 'Đang bật đồng bộ'
                      : 'Chưa bật'}
                  </span>
                </div>

                <p className="text-xs text-neutral-300 leading-relaxed">
                  Mỗi khi đến gần ngã rẽ, app tự gửi thông báo mũi tên (ví dụ:{' '}
                  <strong className="text-emerald-300">↱ 120 m · Rẽ phải vào Lê Lợi</strong>) để{' '}
                  <strong className="text-white">Huawei Health</strong> đẩy thẳng lên mặt đồng hồ GT 3 Pro kèm rung cổ tay — không cần cài thêm phần mềm trên máy tính.
                </p>

                <div className="text-[11px] text-neutral-400 space-y-1 border-t border-white/[0.06] pt-2.5">
                  <div>
                    Trên điện thoại: Mở <strong className="text-neutral-200">Huawei Health → Thiết bị → GT 3 Pro → Thông báo</strong> → Bật cho <strong className="text-neutral-200">Chrome</strong> hoặc <strong className="text-neutral-200">GT Nav Pro</strong>.
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={onToggleWatchMirror}
                    className={`h-10 px-4 rounded-xl text-xs font-semibold flex items-center gap-2 transition-colors ${
                      watchMirrorEnabled && notifPermission === 'granted'
                        ? 'bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 hover:bg-emerald-500/25'
                        : 'bg-emerald-500 text-black hover:bg-emerald-400'
                    }`}
                  >
                    <Bell className="w-4 h-4" />
                    <span>
                      {watchMirrorEnabled && notifPermission === 'granted'
                        ? 'Tắt đồng bộ thông báo'
                        : 'Bật đồng bộ lên GT 3 Pro'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleTestNotification}
                    className="h-10 px-4 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] text-xs font-semibold text-white transition-colors"
                  >
                    Gửi thử ngã rẽ lên đồng hồ
                  </button>
                </div>

                {testNotifFeedback && (
                  <p className="text-xs text-emerald-300 leading-relaxed">
                    {testNotifFeedback}
                  </p>
                )}
              </div>

              {/* Step 3: Web Bluetooth Watch Detection */}
              <div className="p-4 rounded-2xl bg-[#090B0E] border border-white/[0.08] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-white">
                    <Bluetooth className="w-4 h-4 text-sky-400" />
                    <span>03. Kiểm tra Bluetooth Huawei Watch GT 3 Pro</span>
                  </div>
                  {detectedBluetoothWatch && (
                    <span className="text-xs font-medium text-sky-300">
                      {detectedBluetoothWatch}
                    </span>
                  )}
                </div>
                <p className="text-xs text-neutral-400 leading-relaxed">
                  Trên Chrome Android, bạn có thể quét xác nhận đồng hồ GT 3 Pro ở gần và kết nối âm thanh Bluetooth để nghe giọng nói chỉ đường qua tai nghe hoặc loa đồng hồ.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleScanBluetooth}
                    disabled={isScanningBt}
                    className="h-10 px-4 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 text-sky-300 text-xs font-semibold flex items-center gap-2 transition-colors"
                  >
                    <Bluetooth className="w-4 h-4" />
                    <span>
                      {isScanningBt
                        ? 'Đang quét Bluetooth...'
                        : 'Quét tìm Huawei Watch GT 3 Pro'}
                    </span>
                  </button>

                  {bridgeStatus.isNativeHost && (
                    <button
                      type="button"
                      onClick={onConnectNativeWatch}
                      className="h-10 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-semibold flex items-center gap-2 transition-colors"
                    >
                      <Watch className="w-4 h-4" />
                      <span>Kết nối Wear Engine gốc</span>
                    </button>
                  )}
                </div>
                {btFeedback && (
                  <p className="text-xs text-neutral-300 leading-relaxed">
                    {btFeedback}
                  </p>
                )}
              </div>
            </>
          ) : (
            <>
              {/* Native Developer Kit Tab */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-[#090B0E] border border-white/[0.08] flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-white">
                      <Bluetooth className="w-4 h-4 text-sky-400" />
                      <span>Cầu nối Huawei Wear Engine</span>
                    </div>
                    <p className="text-xs text-neutral-400 leading-relaxed">
                      {bridgeStatus.isNativeHost
                        ? bridgeStatus.message ||
                          'Đang chạy trong Android Companion APK.'
                        : 'Cầu nối window.GtWatchBridge đã tích hợp sẵn để truyền gói JSON trực tiếp sang app đồng hồ .hap.'}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={onConnectNativeWatch}
                    disabled={!bridgeStatus.isNativeHost}
                    className="h-10 px-4 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:bg-white/[0.07] disabled:text-neutral-400 text-black text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
                  >
                    <Watch className="w-4 h-4" />
                    <span>
                      {bridgeStatus.isNativeHost
                        ? 'Kết nối Wear Engine'
                        : 'Kích hoạt khi chạy trong APK Android'}
                    </span>
                  </button>
                </div>

                <div className="p-4 rounded-2xl bg-[#090B0E] border border-emerald-500/25 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-white">
                      <Download className="w-4 h-4 text-emerald-400" />
                      <span>Tải mã nguồn DevEco + Android Studio</span>
                    </div>
                    <p className="text-xs text-neutral-400 leading-relaxed">
                      Dành cho lập trình viên muốn build app mặt đồng hồ riêng (.hap) cho GT 3 Pro và APK cầu nối Android.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleDownloadZip}
                    disabled={isDownloading}
                    className="h-10 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-black text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    <span>
                      {isDownloading
                        ? 'Đang đóng gói ZIP...'
                        : 'Tải bộ mã nguồn (.zip)'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Live P2P Packet Preview */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-neutral-200">
                    Gói dữ liệu đồng bộ sang GT 3 Pro
                  </span>
                  <span className="font-mono text-[11px] text-neutral-400">
                    com.gtnavpro.companion → com.gtnavpro.watch
                  </span>
                </div>
                <pre className="p-3.5 rounded-xl bg-[#090B0E] border border-white/[0.08] font-mono text-[11px] text-emerald-300 overflow-x-auto leading-relaxed">
                  {JSON.stringify(
                    latestPacket ?? {
                      type: 'nav_update',
                      icon: 'right',
                      distanceText: '150 m',
                      streetName: 'Đường Lê Lợi',
                      remainingDuration: '5 phút',
                      remainingDistance: '1,2 km',
                      etaClock: '14:25',
                      haptic: 'right',
                    },
                    null,
                    2,
                  )}
                </pre>
              </div>

              {/* Source Code Preview */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {previewFiles.map((file) => (
                      <button
                        key={file.id}
                        type="button"
                        onClick={() => setSelectedFileId(file.id)}
                        className={`h-8 px-3 rounded-lg text-xs font-medium transition-colors ${
                          selectedFileId === file.id
                            ? 'bg-white/14 text-white'
                            : 'bg-white/[0.04] text-neutral-400 hover:text-neutral-200'
                        }`}
                      >
                        {file.label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs text-neutral-200 flex items-center gap-1.5 transition-colors"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Đã sao chép</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Sao chép</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="rounded-xl bg-[#090B0E] border border-white/[0.08] overflow-hidden">
                  <div className="px-3.5 py-2 border-b border-white/[0.06] font-mono text-[11px] text-neutral-400 truncate">
                    {activeFile.path}
                  </div>
                  <pre className="p-3.5 max-h-56 overflow-auto panel-scroll font-mono text-[11px] text-neutral-300 leading-relaxed whitespace-pre">
                    {activeFile.content}
                  </pre>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
