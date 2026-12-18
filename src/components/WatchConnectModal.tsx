import { useMemo, useState } from 'react';
import {
  Bluetooth,
  Check,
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

interface WatchConnectModalProps {
  open: boolean;
  onClose: () => void;
  bridgeStatus: NativeBridgeStatus;
  onConnectNativeWatch: () => void;
  latestPacket: WatchTurnPacket | null;
}

export function WatchConnectModal({
  open,
  onClose,
  bridgeStatus,
  onConnectNativeWatch,
  latestPacket,
}: WatchConnectModalProps) {
  const [isDownloading, setIsDownloading] = useState(false);
  const [selectedFileId, setSelectedFileId] = useState('watch-js');
  const [copied, setCopied] = useState(false);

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

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gt-connect-title"
    >
      <div className="w-full max-w-3xl max-h-[90vh] bg-[#101318] border border-white/12 rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2
              id="gt-connect-title"
              className="font-display text-lg font-bold text-white"
            >
              Kết nối &amp; Cài đặt cho Huawei Watch GT 3 Pro
            </h2>
            <p className="text-xs text-neutral-400 mt-0.5">
              Bộ mã nguồn hoàn chỉnh: App đồng hồ HarmonyOS (.hap) + App cầu nối Android (Wear Engine)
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

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto panel-scroll p-6 space-y-6">
          {/* Section 1: Live Connection Status + 1-Click ZIP Download */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Native Bluetooth P2P Link Box */}
            <div className="p-4 rounded-2xl bg-[#090B0E] border border-white/[0.08] flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-white">
                  <Bluetooth className="w-4 h-4 text-sky-400" />
                  <span>Cầu nối Huawei Wear Engine</span>
                </div>
                <p className="text-xs text-neutral-400 leading-relaxed">
                  {bridgeStatus.isNativeHost
                    ? bridgeStatus.message ||
                      'Đang chạy trong Android Companion APK. Nhấn nút bên dưới để ghép nối với GT 3 Pro qua Huawei Health.'
                    : 'Ứng dụng này đã tích hợp sẵn cầu nối window.GtWatchBridge. Khi mở trong APK Android Companion, mọi lệnh rẽ và rung sẽ tự truyền sang đồng hồ.'}
                </p>
                {bridgeStatus.deviceName && (
                  <p className="text-xs text-emerald-400 font-medium">
                    Thiết bị: {bridgeStatus.deviceName}
                  </p>
                )}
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
                    ? bridgeStatus.connected
                      ? 'Đã kết nối · Kiểm tra lại'
                      : 'Kết nối Huawei Watch GT 3 Pro'
                    : 'Chỉ kích hoạt khi mở trên APK Android'}
                </span>
              </button>
            </div>

            {/* Download Ready-to-Build Native Projects */}
            <div className="p-4 rounded-2xl bg-[#090B0E] border border-emerald-500/25 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-white">
                  <Smartphone className="w-4 h-4 text-emerald-400" />
                  <span>Tải bộ dự án Native (Watch + Phone)</span>
                </div>
                <p className="text-xs text-neutral-400 leading-relaxed">
                  Gồm sẵn thư mục <strong className="text-neutral-200">huawei-gt3pro-watch</strong> (DevEco Studio 466×466) và <strong className="text-neutral-200">android-companion</strong> (Android Studio Kotlin Wear Engine đã điền sẵn URL ứng dụng này).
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
                    : 'Tải trọn bộ cài đặt (.zip)'}
                </span>
              </button>
            </div>
          </div>

          {/* Section 2: Live P2P Packet Preview */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-neutral-200">
                Gói dữ liệu P2P đang sẵn sàng gửi tới GT 3 Pro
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

          {/* Section 3: Interactive Native Source Code Preview */}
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
              <pre className="p-3.5 max-h-60 overflow-auto panel-scroll font-mono text-[11px] text-neutral-300 leading-relaxed whitespace-pre">
                {activeFile.content}
              </pre>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
