import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Bell,
  BellRing,
  Bluetooth,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  ExternalLink,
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
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [chromeEnabledInHealth, setChromeEnabledInHealth] = useState(false);

  const [testNotifFeedback, setTestNotifFeedback] = useState<string | null>(
    null,
  );
  const [isScanningBt, setIsScanningBt] = useState(false);
  const [btFeedback, setBtFeedback] = useState<string | null>(null);

  const isInsideIframe = useMemo(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.self !== window.top;
    } catch {
      return true;
    }
  }, []);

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
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Ignore clipboard restriction
    }
  };

  const handleCopyAppUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      // Ignore clipboard restriction
    }
  };

  const handleTestNotification = async () => {
    if (notifPermission !== 'granted') {
      await onToggleWatchMirror();
    }
    const ok = await sendTestWatchNotification();
    if (ok) {
      setTestNotifFeedback(
        'Đã gửi thông báo “↱ 120 m · Rẽ phải vào Đường Lê Lợi” từ trình duyệt. Nếu đồng hồ GT 3 Pro chưa rung, hãy kiểm tra trong Huawei Health → Thông báo đã bật mục Chrome chưa.',
      );
    } else if (isInsideIframe) {
      setTestNotifFeedback(
        'Khung xem trước đang chặn thông báo hệ thống. Hãy mở trực tiếp đường dẫn app bằng Chrome trên điện thoại Android rồi thử lại.',
      );
    } else {
      setTestNotifFeedback(
        'Trình duyệt chưa được cấp quyền Thông báo. Vào Cài đặt trang web của Chrome để bật Thông báo cho trang này.',
      );
    }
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

  const notifReady = watchMirrorEnabled && notifPermission === 'granted';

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
                Kết nối với Huawei Watch GT 3 Pro thật
              </h2>
              <p className="text-xs text-neutral-400 mt-0.5">
                Cách hiện chỉ đường trực tiếp lên mặt đồng hồ qua Huawei Health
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
              <span>Kết nối ngay qua Huawei Health</span>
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
              <span>Đưa lên AppGallery (Build .hap + APK)</span>
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto panel-scroll p-6 space-y-5">
          {tab === 'quick' ? (
            <>
              {/* Crucial Clarification: Why "GT Nav Pro" is NOT listed by name inside Huawei Health */}
              <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-400/30 space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-amber-200">
                  <AlertCircle className="w-4 h-4 shrink-0 text-amber-300" />
                  <span>Vì sao mở Huawei Health không thấy tên “GT Nav Pro”?</span>
                </div>
                <p className="text-xs text-amber-100/90 leading-relaxed">
                  Trong <strong>Huawei Health → Thông báo</strong>, ứng dụng web cài từ trình duyệt sẽ gửi thông báo dưới tên trình duyệt <strong className="text-white">Chrome</strong> (Android) chứ không hiện tên riêng “GT Nav Pro”. Còn mục <strong>AppGallery</strong> trong Huawei Health chỉ hiện các app <code>.hap</code> đã được lập trình viên nộp lên kho Huawei.
                </p>
              </div>

              {/* Iframe warning when viewed inside AI Studio preview */}
              {isInsideIframe && (
                <div className="p-4 rounded-2xl bg-sky-500/10 border border-sky-400/25 space-y-2.5">
                  <div className="text-xs font-semibold text-sky-200">
                    Mở ứng dụng trực tiếp bằng Chrome trên điện thoại Android
                  </div>
                  <p className="text-xs text-neutral-300 leading-relaxed">
                    Hiện bạn đang xem ứng dụng trong khung xem trước. Hãy xuất bản (Publish) ứng dụng rồi mở đường dẫn trực tiếp bằng <strong>Google Chrome</strong> trên điện thoại đang kết nối với GT 3 Pro để cài app và gửi thông báo sang đồng hồ.
                  </p>
                  <button
                    type="button"
                    onClick={handleCopyAppUrl}
                    className="h-9 px-3.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/35 text-sky-200 text-xs font-semibold inline-flex items-center gap-2 transition-colors"
                  >
                    {copiedUrl ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Đã sao chép đường dẫn</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Sao chép đường dẫn hiện tại</span>
                      </>
                    )}
                  </button>
                </div>
              )}

              {/* Step 1: Install on Phone */}
              <div className="p-4 rounded-2xl bg-[#090B0E] border border-white/[0.08] space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Smartphone className="w-4 h-4 text-emerald-400" />
                  <span>Bước 1. Cài GT Nav Pro lên điện thoại</span>
                </div>
                <p className="text-xs text-neutral-400 leading-relaxed">
                  Mở bằng <strong className="text-neutral-200">Chrome</strong> trên Android (hoặc Safari trên iPhone) rồi bấm nút dưới để lưu app ra màn hình chính.
                </p>
                <PWAInstallButton variant="card" />
              </div>

              {/* Step 2: Enable Chrome inside Huawei Health Notifications */}
              <div className="p-4 rounded-2xl bg-[#090B0E] border border-emerald-500/25 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-white">
                    <BellRing className="w-4 h-4 text-emerald-400" />
                    <span>Bước 2. Bật mục “Chrome” trong Huawei Health</span>
                  </div>
                  <span
                    className={`text-xs font-semibold ${
                      notifReady ? 'text-emerald-400' : 'text-neutral-400'
                    }`}
                  >
                    {notifReady ? 'App đã bật' : 'Chưa bật'}
                  </span>
                </div>

                <ol className="space-y-2 text-xs text-neutral-300 leading-relaxed">
                  <li>
                    <strong className="text-white">1.</strong> Mở ứng dụng <strong className="text-white">Huawei Health</strong> trên điện thoại Android.
                  </li>
                  <li>
                    <strong className="text-white">2.</strong> Chọn tab <strong className="text-white">Thiết bị (Devices)</strong> → chọn <strong className="text-white">HUAWEI WATCH GT 3 Pro</strong>.
                  </li>
                  <li>
                    <strong className="text-white">3.</strong> Chọn <strong className="text-white">Thông báo (Notifications)</strong> → bật công tắc trên cùng.
                  </li>
                  <li>
                    <strong className="text-white">4.</strong> Kéo xuống tìm đúng mục <strong className="text-emerald-300">Chrome</strong> (không tìm tên GT Nav Pro) và <strong className="text-white">gạt bật lên</strong>.
                  </li>
                </ol>

                <label className="flex items-center gap-2.5 pt-1 text-xs text-neutral-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={chromeEnabledInHealth}
                    onChange={(e) => setChromeEnabledInHealth(e.target.checked)}
                    className="w-4 h-4 accent-emerald-500 rounded"
                  />
                  <span>Tôi đã bật thông báo cho Chrome trong Huawei Health</span>
                </label>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={onToggleWatchMirror}
                    className={`h-10 px-4 rounded-xl text-xs font-semibold flex items-center gap-2 transition-colors ${
                      notifReady
                        ? 'bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 hover:bg-emerald-500/25'
                        : 'bg-emerald-500 text-black hover:bg-emerald-400'
                    }`}
                  >
                    {notifReady ? (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Đang bật đẩy ngã rẽ (Bấm để tắt)</span>
                      </>
                    ) : (
                      <>
                        <Bell className="w-4 h-4" />
                        <span>Cấp quyền &amp; Bật đẩy ngã rẽ</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleTestNotification}
                    className="h-10 px-4 rounded-xl bg-white/[0.09] hover:bg-white/[0.15] text-xs font-semibold text-white transition-colors"
                  >
                    Gửi thử ngã rẽ lên GT 3 Pro
                  </button>
                </div>

                {testNotifFeedback && (
                  <p className="text-xs text-emerald-300 leading-relaxed">
                    {testNotifFeedback}
                  </p>
                )}
              </div>

              {/* Step 3: Bluetooth Audio / Watch Scan */}
              <div className="p-4 rounded-2xl bg-[#090B0E] border border-white/[0.08] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-white">
                    <Bluetooth className="w-4 h-4 text-sky-400" />
                    <span>Bước 3. Kiểm tra Bluetooth GT 3 Pro</span>
                  </div>
                  {detectedBluetoothWatch && (
                    <span className="text-xs font-medium text-sky-300">
                      {detectedBluetoothWatch}
                    </span>
                  )}
                </div>
                <p className="text-xs text-neutral-400 leading-relaxed">
                  Đảm bảo GT 3 Pro đang kết nối Bluetooth trong Huawei Health. Bạn có thể bấm quét thử từ Chrome Android để xác nhận đồng hồ ở gần.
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
              {/* Native AppGallery / DevEco Explanation */}
              <div className="p-4 rounded-2xl bg-[#090B0E] border border-white/[0.08] space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-white">
                  <ExternalLink className="w-4 h-4 text-sky-400" />
                  <span>Muốn có biểu tượng app riêng trong mục AppGallery của Huawei Health?</span>
                </div>
                <p className="text-xs text-neutral-400 leading-relaxed">
                  Huawei khóa việc cài trực tiếp app lên GT 3 Pro từ trình duyệt. Để app xuất hiện trong <strong className="text-neutral-200">Huawei Health → AppGallery</strong> giống G Navigation, cần tải bộ mã nguồn bên dưới về máy tính để build file <code className="text-emerald-300">.hap</code> bằng <strong className="text-neutral-200">Huawei DevEco Studio</strong> và file <code className="text-sky-300">.apk</code> bằng <strong className="text-neutral-200">Android Studio</strong>.
                </p>
              </div>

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
                      Gồm đủ 2 project: mặt đồng hồ 466×466 (<code>huawei-gt3pro-watch</code>) và app Android Wear Engine (<code>android-companion</code>).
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
                    {copiedCode ? (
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
