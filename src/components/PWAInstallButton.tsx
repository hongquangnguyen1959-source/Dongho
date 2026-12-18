import { useState } from 'react';
import { Check, Copy, Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'card';
}

export function PWAInstallButton({ variant = 'header' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  if (isInstalled) {
    return null;
  }

  const currentUrl =
    typeof window !== 'undefined' ? window.location.href : '';

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) return;
      return;
    }
    setShowGuide(true);
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(currentUrl);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      // Ignore clipboard restriction
    }
  };

  return (
    <>
      {variant === 'header' ? (
        <button
          type="button"
          onClick={handleClick}
          className="h-9 px-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Tải app về máy</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className="w-full h-10 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
        >
          <Download className="w-4 h-4" />
          <span>
            {isInstallable
              ? 'Cài GT Nav Pro lên điện thoại ngay'
              : 'Hướng dẫn cài app về điện thoại'}
          </span>
        </button>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-guide-title"
        >
          <div className="w-full max-w-md bg-[#101318] border border-white/12 rounded-3xl p-6 shadow-2xl space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5 text-emerald-400" />
                </div>
                <div>
                  <h3
                    id="pwa-install-guide-title"
                    className="font-display text-base font-bold text-white"
                  >
                    Cài GT Nav Pro về máy
                  </h3>
                  <p className="text-xs text-neutral-400">
                    Chạy toàn màn hình như app gốc &amp; dùng được ngoại tuyến
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-8 h-8 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-neutral-300 flex items-center justify-center"
                aria-label="Đóng"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-3 text-xs text-neutral-300 leading-relaxed">
                <li className="flex gap-2.5">
                  <span className="font-mono font-bold text-emerald-400">1.</span>
                  <span>
                    Mở ứng dụng này bằng trình duyệt <strong className="text-white">Safari</strong> trên iPhone.
                  </span>
                </li>
                <li className="flex gap-2.5">
                  <span className="font-mono font-bold text-emerald-400">2.</span>
                  <span className="flex items-center gap-1 flex-wrap">
                    Nhấn biểu tượng <Share className="w-3.5 h-3.5 text-sky-400 inline" /> <strong className="text-white">Chia sẻ</strong> ở thanh dưới cùng.
                  </span>
                </li>
                <li className="flex gap-2.5">
                  <span className="font-mono font-bold text-emerald-400">3.</span>
                  <span>
                    Cuộn xuống chọn <strong className="text-white">Thêm vào Màn hình chính (Add to Home Screen)</strong> → nhấn <strong className="text-white">Thêm</strong>.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="space-y-3 text-xs text-neutral-300 leading-relaxed">
                <li className="flex gap-2.5">
                  <span className="font-mono font-bold text-emerald-400">1.</span>
                  <span>
                    Mở liên kết ứng dụng bằng <strong className="text-white">Google Chrome</strong> trên điện thoại Android (nếu đang xem trong khung xem trước, hãy xuất bản hoặc sao chép liên kết bên dưới).
                  </span>
                </li>
                <li className="flex gap-2.5">
                  <span className="font-mono font-bold text-emerald-400">2.</span>
                  <span>
                    Nhấn menu <strong className="text-white">⋮</strong> ở góc trên phải Chrome → chọn <strong className="text-white">Cài đặt ứng dụng (Install app)</strong> hoặc <strong className="text-white">Thêm vào Màn hình chính</strong>.
                  </span>
                </li>
                <li className="flex gap-2.5">
                  <span className="font-mono font-bold text-emerald-400">3.</span>
                  <span>
                    Mở app <strong className="text-white">GT Nav Pro</strong> từ màn hình chính → vào <strong className="text-white">Kết nối GT 3 Pro</strong> để bật đồng bộ ngã rẽ lên đồng hồ qua Huawei Health.
                  </span>
                </li>
              </ol>
            )}

            <div className="pt-1 flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyLink}
                className="flex-1 h-10 px-3 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] text-xs font-semibold text-white flex items-center justify-center gap-2 transition-colors"
              >
                {copiedUrl ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Đã sao chép liên kết</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Sao chép liên kết mở trên điện thoại</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="h-10 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-semibold transition-colors"
              >
                Đã hiểu
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
