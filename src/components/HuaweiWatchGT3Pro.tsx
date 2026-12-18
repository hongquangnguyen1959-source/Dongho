import { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  Crosshair,
  ListOrdered,
  Map as MapIcon,
  Mic,
  Moon,
  Navigation,
  Pause,
  Play,
  Settings,
  Square,
  Sun,
  Vibrate,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  HapticEvent,
  LatLng,
  MapTheme,
  NavigationRoute,
  RouteStep,
  SavedPlace,
  VoiceSettings,
  WatchScreen,
} from '../types/navigation';
import {
  formatDistance,
  formatDuration,
  formatEtaTime,
} from '../services/routingService';
import { ManeuverGlyph } from './ManeuverGlyph';
import { CircularWatchMap } from './CircularWatchMap';

interface HuaweiWatchGT3ProProps {
  /** Render full-screen circular watch mode (e.g., on mobile/watch browser) vs framed titanium watch bezel */
  standaloneMode: boolean;
  screen: WatchScreen;
  onScreenChange: (screen: WatchScreen) => void;
  aodMode: boolean;
  onToggleAod: () => void;
  mapTheme: MapTheme;
  onToggleMapTheme: () => void;
  userPosition: LatLng;
  headingDeg: number;
  zoom: number;
  onZoomChange: (zoom: number) => void;
  followUser: boolean;
  onRecenter: () => void;
  onUserDragMap: () => void;
  onMapTap: (loc: LatLng) => void;
  route: NavigationRoute | null;
  isNavigating: boolean;
  isSimulating: boolean;
  onToggleSimulation: () => void;
  onStopNavigation: () => void;
  activeStepIndex: number;
  distanceToNextTurn: number;
  remainingDistance: number;
  remainingDuration: number;
  progressRatio: number;
  traveledSegmentIndex: number;
  voiceSettings: VoiceSettings;
  onUpdateVoiceSettings: (patch: Partial<VoiceSettings>) => void;
  onRepeatVoice: () => void;
  onSpeakStep: (step: RouteStep) => void;
  isListeningVoice: boolean;
  voiceTranscript: string;
  voiceError: string | null;
  onTriggerVoiceSearch: () => void;
  savedPlaces: SavedPlace[];
  onQuickRouteToSaved: (place: SavedPlace) => void;
  isLoadingRoute: boolean;
  lastHaptic: HapticEvent | null;
}

export function HuaweiWatchGT3Pro({
  standaloneMode,
  screen,
  onScreenChange,
  aodMode,
  onToggleAod,
  mapTheme,
  onToggleMapTheme,
  userPosition,
  headingDeg,
  zoom,
  onZoomChange,
  followUser,
  onRecenter,
  onUserDragMap,
  onMapTap,
  route,
  isNavigating,
  isSimulating,
  onToggleSimulation,
  onStopNavigation,
  activeStepIndex,
  distanceToNextTurn,
  remainingDistance,
  remainingDuration,
  progressRatio,
  traveledSegmentIndex,
  voiceSettings,
  onUpdateVoiceSettings,
  onRepeatVoice,
  onSpeakStep,
  isListeningVoice,
  voiceTranscript,
  voiceError,
  onTriggerVoiceSearch,
  savedPlaces,
  onQuickRouteToSaved,
  isLoadingRoute,
  lastHaptic,
}: HuaweiWatchGT3ProProps) {
  const [clockText, setClockText] = useState(() =>
    new Date().toLocaleTimeString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }),
  );
  const [crownFeedback, setCrownFeedback] = useState<string | null>(null);
  const crownTimerRef = useRef<number | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => {
      setClockText(
        new Date().toLocaleTimeString('vi-VN', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        }),
      );
    }, 15000);
    return () => window.clearInterval(id);
  }, []);

  const flashCrownFeedback = (label: string) => {
    setCrownFeedback(label);
    if (crownTimerRef.current) window.clearTimeout(crownTimerRef.current);
    crownTimerRef.current = window.setTimeout(() => {
      setCrownFeedback(null);
    }, 950);
  };

  /** Digital Crown rotation: zooms map in Map mode, or scrolls list in Steps/Saved/Settings */
  const handleCrownRotate = (direction: 'up' | 'down') => {
    if (aodMode) {
      onToggleAod();
      return;
    }
    if (screen === 'map') {
      const nextZoom = Math.min(19, Math.max(12, zoom + (direction === 'up' ? 1 : -1)));
      onZoomChange(nextZoom);
      flashCrownFeedback(`Zoom ${nextZoom}×`);
    } else if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollBy({
        top: direction === 'up' ? -72 : 72,
        behavior: 'smooth',
      });
      flashCrownFeedback(direction === 'up' ? 'Cuộn lên' : 'Cuộn xuống');
    }
  };

  /** Top Crown press: returns to active Map or recenters GPS */
  const handleCrownPress = () => {
    if (aodMode) {
      onToggleAod();
      return;
    }
    if (screen !== 'map') {
      onScreenChange('map');
    } else {
      onRecenter();
      flashCrownFeedback('Định vị');
    }
  };

  /** Bottom GT 3 Pro button: cycles primary navigation views (Map ↔ Turn Arrow ↔ Steps) */
  const handleSideButtonPress = () => {
    if (aodMode) {
      onToggleAod();
      return;
    }
    if (!route) {
      onScreenChange(screen === 'saved' ? 'map' : 'saved');
      return;
    }
    if (screen === 'map') {
      onScreenChange('turn');
    } else if (screen === 'turn') {
      onScreenChange('steps');
    } else {
      onScreenChange('map');
    }
  };

  const currentStep: RouteStep | null =
    route && route.steps.length > 0
      ? route.steps[Math.min(activeStepIndex, route.steps.length - 1)]
      : null;

  const upcomingStep: RouteStep | null =
    route && activeStepIndex + 1 < route.steps.length
      ? route.steps[activeStepIndex + 1]
      : null;

  // Perimeter SVG progress ring math (466px screen diameter)
  const ringRadius = 224;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset =
    ringCircumference * (1 - Math.min(1, Math.max(0, progressRatio)));

  const watchFace = (
    <div
      onWheel={(e) => {
        if (screen === 'map') {
          e.preventDefault();
          handleCrownRotate(e.deltaY < 0 ? 'up' : 'down');
        }
      }}
      className={`relative rounded-full overflow-hidden bg-black select-none ${
        standaloneMode
          ? 'w-[min(92vw,92vh,466px)] h-[min(92vw,92vh,466px)] shadow-2xl border border-white/15'
          : 'w-[340px] h-[340px] sm:w-[404px] sm:h-[404px] xl:w-[430px] xl:h-[430px]'
      }`}
    >
      {/* Persistent Map underneath when on Map screen so Leaflet stays warm & instant */}
      <div
        className={`absolute inset-0 transition-opacity duration-200 ${
          screen === 'map' && !aodMode ? 'opacity-100 z-10' : 'opacity-0 pointer-events-none z-0'
        }`}
      >
        <CircularWatchMap
          center={userPosition}
          headingDeg={headingDeg}
          zoom={zoom}
          theme={mapTheme}
          route={route}
          traveledSegmentIndex={traveledSegmentIndex}
          followUser={followUser}
          onUserDrag={onUserDragMap}
          onZoomChange={onZoomChange}
          onMapTap={onMapTap}
        />
      </div>

      {/* Circular Outer Progress Arc (Active during route navigation) */}
      {route && isNavigating && !aodMode && (
        <svg
          viewBox="0 0 466 466"
          className="absolute inset-0 w-full h-full pointer-events-none z-30 -rotate-90"
          aria-hidden="true"
        >
          <circle
            cx="233"
            cy="233"
            r={ringRadius}
            fill="none"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="4"
          />
          <circle
            cx="233"
            cy="233"
            r={ringRadius}
            fill="none"
            stroke="#10B981"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeDasharray={ringCircumference}
            strokeDashoffset={ringDashOffset}
            className="transition-all duration-300"
          />
        </svg>
      )}

      {/* Subtle circular bezel vignette for OLED depth */}
      <div
        className="absolute inset-0 rounded-full pointer-events-none z-30"
        style={{
          boxShadow: 'inset 0 0 18px rgba(0,0,0,0.85)',
        }}
      />

      {/* Haptic Visual Ripple on Turn Announcement */}
      {lastHaptic && !aodMode && (
        <div
          key={lastHaptic.id}
          className="absolute inset-3 rounded-full pointer-events-none z-40 haptic-pulse-ring border border-emerald-400/60"
        />
      )}

      {/* Right-Edge HarmonyOS Crown Arc Indicator */}
      {crownFeedback && !aodMode && (
        <div className="absolute right-3 top-1/2 -translate-y-1/2 z-50 flex items-center gap-1.5 bg-black/85 backdrop-blur-md border border-white/15 px-2.5 py-1 rounded-full text-[11px] font-mono text-emerald-300 pointer-events-none">
          <span>{crownFeedback}</span>
        </div>
      )}

      {/* ================= ALWAYS-ON DISPLAY (AOD) SCREEN ================= */}
      {aodMode && (
        <button
          type="button"
          onClick={onToggleAod}
          className="absolute inset-0 z-50 bg-black flex flex-col items-center justify-between py-8 px-10 text-center cursor-pointer"
          aria-label="Chạm để đánh thức màn hình đồng hồ"
        >
          <span className="font-mono text-sm tracking-widest text-neutral-400 tabular-nums">
            {clockText}
          </span>

          {currentStep && isNavigating ? (
            <div className="flex flex-col items-center gap-2">
              <ManeuverGlyph
                type={currentStep.icon}
                exitNumber={currentStep.exitNumber}
                className="w-16 h-16 text-emerald-400/90"
              />
              <div className="font-display text-4xl font-bold tracking-tight text-white/90 tabular-nums">
                {formatDistance(distanceToNextTurn, voiceSettings.language)}
              </div>
              <p className="text-xs text-neutral-400 max-w-[210px] truncate">
                {currentStep.streetName}
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <Navigation className="w-10 h-10 text-neutral-500" />
              <div className="font-display text-5xl font-semibold text-white/85 tabular-nums">
                {clockText}
              </div>
              <p className="text-xs text-neutral-500">GT Nav Pro · AOD</p>
            </div>
          )}

          <span className="text-[11px] text-neutral-500">
            Chạm để bật màn hình
          </span>
        </button>
      )}

      {/* ================= MAP NAVIGATION OVERLAY (CIRCULAR SAFE-ZONE) ================= */}
      {screen === 'map' && !aodMode && (
        <div className="absolute inset-0 z-20 pointer-events-none flex flex-col justify-between">
          {/* Top Arc: Compact Turn Banner OR Watch Clock */}
          <div className="pt-3 px-10 flex flex-col items-center">
            {isNavigating && currentStep ? (
              <button
                type="button"
                onClick={() => onScreenChange('turn')}
                className="pointer-events-auto w-full max-w-[260px] bg-emerald-600/95 hover:bg-emerald-500 active:scale-[0.98] transition-all text-white rounded-[22px] px-3.5 py-2 shadow-xl shadow-black/60 flex items-center gap-2.5 border border-emerald-300/25"
                title="Chuyển sang chế độ mũi tên lớn"
              >
                <div className="shrink-0 w-9 h-9 rounded-full bg-black/20 flex items-center justify-center">
                  <ManeuverGlyph
                    type={currentStep.icon}
                    exitNumber={currentStep.exitNumber}
                    className="w-6 h-6 text-white"
                  />
                </div>
                <div className="min-w-0 text-left flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-display text-lg font-bold leading-none tabular-nums">
                      {formatDistance(distanceToNextTurn, voiceSettings.language)}
                    </span>
                    <span className="font-mono text-[10px] text-emerald-100/90 tabular-nums">
                      {clockText}
                    </span>
                  </div>
                  <p className="text-[11px] font-medium text-emerald-50 truncate mt-0.5">
                    {currentStep.streetName}
                  </p>
                </div>
              </button>
            ) : (
              <div className="pointer-events-auto flex items-center gap-2 bg-black/80 backdrop-blur-md border border-white/12 px-4 py-1.5 rounded-full shadow-lg">
                <span className="font-mono text-xs font-semibold text-white tabular-nums">
                  {clockText}
                </span>
                <span className="text-neutral-500 text-xs" aria-hidden="true">·</span>
                <span className="text-xs font-medium text-emerald-400">
                  {isLoadingRoute ? 'Đang tìm đường...' : 'GT Nav Pro'}
                </span>
              </div>
            )}
          </div>

          {/* Middle Left & Right Ergonomic Circular Edge Controls */}
          <div className="px-3.5 flex items-center justify-between">
            {/* Left edge stack: Voice Search + Saved Places */}
            <div className="flex flex-col gap-2 pointer-events-auto">
              <button
                type="button"
                onClick={() => {
                  onScreenChange('voice');
                  onTriggerVoiceSearch();
                }}
                className="w-10 h-10 rounded-full bg-black/82 hover:bg-neutral-900 border border-white/15 text-white flex items-center justify-center shadow-lg active:scale-95 transition-transform"
                title="Tìm điểm đến bằng giọng nói"
                aria-label="Tìm điểm đến bằng giọng nói"
              >
                <Mic className="w-4 h-4 text-emerald-400" />
              </button>
              <button
                type="button"
                onClick={() => onScreenChange('saved')}
                className="w-10 h-10 rounded-full bg-black/82 hover:bg-neutral-900 border border-white/15 text-neutral-200 flex items-center justify-center shadow-lg active:scale-95 transition-transform"
                title="Địa điểm đã lưu"
                aria-label="Địa điểm đã lưu"
              >
                <Bookmark className="w-4 h-4" />
              </button>
            </div>

            {/* Right edge stack: GPS Recenter + Arrow Mode / Settings */}
            <div className="flex flex-col gap-2 pointer-events-auto">
              <button
                type="button"
                onClick={onRecenter}
                className={`w-10 h-10 rounded-full border flex items-center justify-center shadow-lg active:scale-95 transition-all ${
                  followUser
                    ? 'bg-sky-500/25 border-sky-400/50 text-sky-300'
                    : 'bg-black/82 border-white/15 text-neutral-200 hover:bg-neutral-900'
                }`}
                title="Về vị trí hiện tại"
                aria-label="Về vị trí hiện tại"
              >
                <Crosshair className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onScreenChange(isNavigating ? 'steps' : 'settings')}
                className="w-10 h-10 rounded-full bg-black/82 hover:bg-neutral-900 border border-white/15 text-neutral-200 flex items-center justify-center shadow-lg active:scale-95 transition-transform"
                title={isNavigating ? 'Danh sách ngã rẽ' : 'Cài đặt đồng hồ'}
                aria-label={isNavigating ? 'Danh sách ngã rẽ' : 'Cài đặt đồng hồ'}
              >
                {isNavigating ? (
                  <ListOrdered className="w-4 h-4" />
                ) : (
                  <Settings className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {/* Bottom Arc: ETA Bar & Quick Navigation Actions */}
          <div className="pb-4 px-10 flex flex-col items-center gap-1.5">
            {isNavigating && route ? (
              <div className="pointer-events-auto w-full max-w-[248px] bg-black/88 backdrop-blur-md border border-white/14 rounded-[22px] px-3 py-2 shadow-xl flex flex-col items-center gap-1.5">
                <div className="flex items-center justify-center gap-1.5 text-[11px] font-medium tabular-nums">
                  <span className="text-emerald-400 font-semibold">
                    {formatDuration(remainingDuration, voiceSettings.language)}
                  </span>
                  <span className="text-neutral-600" aria-hidden="true">·</span>
                  <span className="text-neutral-200">
                    {formatDistance(remainingDistance, voiceSettings.language)}
                  </span>
                  <span className="text-neutral-600" aria-hidden="true">·</span>
                  <span className="font-mono text-neutral-400">
                    {formatEtaTime(remainingDuration)}
                  </span>
                </div>

                <div className="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateVoiceSettings({ enabled: !voiceSettings.enabled })
                    }
                    className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
                      voiceSettings.enabled
                        ? 'bg-white/12 text-white hover:bg-white/20'
                        : 'bg-rose-500/20 text-rose-300 hover:bg-rose-500/30'
                    }`}
                    title={voiceSettings.enabled ? 'Tắt giọng nói' : 'Bật giọng nói'}
                    aria-label={voiceSettings.enabled ? 'Tắt giọng nói' : 'Bật giọng nói'}
                  >
                    {voiceSettings.enabled ? (
                      <Volume2 className="w-4 h-4" />
                    ) : (
                      <VolumeX className="w-4 h-4" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={onToggleSimulation}
                    className={`h-9 px-3.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                      isSimulating
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-400/35'
                        : 'bg-emerald-500 text-black hover:bg-emerald-400'
                    }`}
                    title={isSimulating ? 'Tạm dừng mô phỏng' : 'Chạy mô phỏng lộ trình'}
                  >
                    {isSimulating ? (
                      <>
                        <Pause className="w-3.5 h-3.5" />
                        <span>Dừng</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>Chạy thử</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={onStopNavigation}
                    className="w-9 h-9 rounded-full bg-rose-500/20 text-rose-300 hover:bg-rose-500/35 flex items-center justify-center transition-colors"
                    title="Kết thúc dẫn đường"
                    aria-label="Kết thúc dẫn đường"
                  >
                    <Square className="w-3.5 h-3.5 fill-current" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="pointer-events-auto bg-black/82 backdrop-blur-md border border-white/12 rounded-full px-4 py-1.5 text-[11px] text-neutral-300 text-center">
                Chạm bản đồ hoặc nói để dẫn đường
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= G-NAV MINIMALIST TURN-BY-TURN ARROW SCREEN ================= */}
      {screen === 'turn' && !aodMode && (
        <div className="absolute inset-0 z-20 bg-black flex flex-col items-center justify-between py-6 px-9 text-center">
          {/* Top time & mode */}
          <div className="flex items-center gap-2 text-xs text-neutral-400 tabular-nums">
            <span className="font-mono text-white">{clockText}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate max-w-[130px]">
              {route?.destinationName ?? 'Chỉ đường'}
            </span>
          </div>

          {/* Center Giant Glanceable Arrow & Distance */}
          {currentStep ? (
            <div className="flex flex-col items-center w-full">
              <button
                type="button"
                onClick={onRepeatVoice}
                className="group flex flex-col items-center focus:outline-none"
                title="Chạm để đọc lại chỉ dẫn bằng giọng nói"
              >
                <div className="w-24 h-24 rounded-full bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center mb-2 group-active:scale-95 transition-transform">
                  <ManeuverGlyph
                    type={currentStep.icon}
                    exitNumber={currentStep.exitNumber}
                    className="w-16 h-16 text-emerald-400"
                  />
                </div>
                <div className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-white leading-none tabular-nums">
                  {formatDistance(distanceToNextTurn, voiceSettings.language)}
                </div>
                <p className="text-sm font-semibold text-emerald-300 mt-1.5 max-w-[260px] truncate">
                  {currentStep.streetName}
                </p>
              </button>

              {upcomingStep && (
                <div className="mt-2.5 flex items-center justify-center gap-1.5 text-[11px] text-neutral-400 max-w-[230px]">
                  <span className="shrink-0">Sau đó:</span>
                  <ManeuverGlyph
                    type={upcomingStep.icon}
                    exitNumber={upcomingStep.exitNumber}
                    className="w-3.5 h-3.5 text-neutral-200 shrink-0"
                  />
                  <span className="truncate text-neutral-300">
                    {upcomingStep.instruction}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2 text-neutral-400">
              <Navigation className="w-10 h-10 text-neutral-600" />
              <p className="text-xs">Chưa có lộ trình đang chạy</p>
            </div>
          )}

          {/* Bottom Arc Controls */}
          <div className="flex flex-col items-center gap-2">
            {route && (
              <div className="flex items-center gap-1.5 text-[11px] text-neutral-400 tabular-nums">
                <span className="text-emerald-400 font-semibold">
                  {formatDuration(remainingDuration, voiceSettings.language)}
                </span>
                <span aria-hidden="true">·</span>
                <span>{formatDistance(remainingDistance, voiceSettings.language)}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">{formatEtaTime(remainingDuration)}</span>
              </div>
            )}
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => onScreenChange('map')}
                className="h-10 px-4 rounded-full bg-white/10 hover:bg-white/18 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <MapIcon className="w-3.5 h-3.5" />
                <span>Bản đồ</span>
              </button>
              <button
                type="button"
                onClick={onRepeatVoice}
                className="w-10 h-10 rounded-full bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 flex items-center justify-center transition-colors"
                title="Đọc lại chỉ dẫn"
                aria-label="Đọc lại chỉ dẫn"
              >
                <Volume2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onScreenChange('steps')}
                className="w-10 h-10 rounded-full bg-white/10 text-neutral-200 hover:bg-white/18 flex items-center justify-center transition-colors"
                title="Danh sách các bước"
                aria-label="Danh sách các bước"
              >
                <ListOrdered className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= TURN STEPS LIST SCREEN ================= */}
      {screen === 'steps' && !aodMode && (
        <div className="absolute inset-0 z-20 bg-black flex flex-col">
          <div className="pt-5 pb-2 px-12 text-center shrink-0">
            <div className="text-xs font-semibold text-emerald-400">
              Lộ trình chi tiết
            </div>
            <div className="text-[11px] text-neutral-400 truncate mt-0.5">
              {route ? `${route.steps.length} chặng · ${formatDistance(route.totalDistanceMeters)}` : 'Chưa có lộ trình'}
            </div>
          </div>

          <div
            ref={scrollContainerRef}
            className="flex-1 overflow-y-auto watch-scroll px-7 pb-14 space-y-2"
          >
            {route && route.steps.length > 0 ? (
              route.steps.map((step, idx) => {
                const isActive = idx === activeStepIndex;
                const isDone = idx < activeStepIndex;
                return (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() => onSpeakStep(step)}
                    className={`w-full text-left rounded-2xl px-3.5 py-2.5 flex items-center gap-3 transition-colors border ${
                      isActive
                        ? 'bg-emerald-500/20 border-emerald-400/40 text-white'
                        : isDone
                          ? 'bg-white/[0.03] border-white/5 text-neutral-500'
                          : 'bg-white/[0.06] border-white/10 text-neutral-100 hover:bg-white/[0.11]'
                    }`}
                  >
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                        isActive ? 'bg-emerald-500 text-black' : 'bg-white/10 text-white'
                      }`}
                    >
                      <ManeuverGlyph
                        type={step.icon}
                        exitNumber={step.exitNumber}
                        className="w-5 h-5"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold truncate">
                        {step.instruction}
                      </div>
                      <div className="text-[11px] text-neutral-400 tabular-nums mt-0.5">
                        {formatDistance(step.distanceMeters, voiceSettings.language)}
                      </div>
                    </div>
                    <Volume2 className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
                  </button>
                );
              })
            ) : (
              <div className="py-12 text-center text-xs text-neutral-400">
                Chọn điểm đến để xem từng ngã rẽ.
              </div>
            )}
          </div>

          <div className="absolute bottom-3 left-0 right-0 flex justify-center pointer-events-none">
            <button
              type="button"
              onClick={() => onScreenChange('map')}
              className="pointer-events-auto h-9 px-5 rounded-full bg-neutral-900/95 border border-white/15 text-xs font-semibold text-white shadow-lg"
            >
              Về bản đồ
            </button>
          </div>
        </div>
      )}

      {/* ================= SAVED PLACES SCREEN ================= */}
      {screen === 'saved' && !aodMode && (
        <div className="absolute inset-0 z-20 bg-black flex flex-col">
          <div className="pt-5 pb-2 px-12 text-center shrink-0">
            <div className="text-xs font-semibold text-emerald-400">
              Điểm đến nhanh
            </div>
            <div className="text-[11px] text-neutral-400 mt-0.5">
              Chạm để dẫn đường ngay
            </div>
          </div>

          <div
            ref={scrollContainerRef}
            className="flex-1 overflow-y-auto watch-scroll px-7 pb-14 space-y-2"
          >
            {savedPlaces.map((place) => (
              <button
                key={place.id}
                type="button"
                onClick={() => onQuickRouteToSaved(place)}
                className="w-full text-left rounded-2xl px-3.5 py-2.5 bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 transition-colors flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white truncate">
                    {place.label}
                  </div>
                  <div className="text-[11px] text-neutral-400 truncate mt-0.5">
                    {place.address}
                  </div>
                </div>
                <Navigation className="w-4 h-4 text-emerald-400 shrink-0" />
              </button>
            ))}
          </div>

          <div className="absolute bottom-3 left-0 right-0 flex justify-center pointer-events-none">
            <button
              type="button"
              onClick={() => onScreenChange('map')}
              className="pointer-events-auto h-9 px-5 rounded-full bg-neutral-900/95 border border-white/15 text-xs font-semibold text-white shadow-lg"
            >
              Đóng
            </button>
          </div>
        </div>
      )}

      {/* ================= VOICE SEARCH SCREEN ================= */}
      {screen === 'voice' && !aodMode && (
        <div className="absolute inset-0 z-20 bg-black flex flex-col items-center justify-between py-7 px-9 text-center">
          <div className="text-xs font-semibold text-emerald-400">
            Tìm bằng giọng nói
          </div>

          <div className="flex flex-col items-center gap-3">
            <button
              type="button"
              onClick={onTriggerVoiceSearch}
              className={`w-20 h-20 rounded-full flex items-center justify-center transition-all border ${
                isListeningVoice
                  ? 'bg-emerald-500 text-black border-emerald-300 scale-105 shadow-lg shadow-emerald-500/30'
                  : 'bg-white/10 text-emerald-400 border-white/15 hover:bg-white/15'
              }`}
              aria-label="Nhấn để nói điểm đến"
            >
              <Mic className="w-8 h-8" />
            </button>

            <div className="min-h-[42px] flex flex-col items-center justify-center">
              {isListeningVoice ? (
                <p className="text-sm font-medium text-white">
                  Đang lắng nghe... hãy nói điểm đến
                </p>
              ) : voiceTranscript ? (
                <p className="text-sm font-semibold text-emerald-300 max-w-[240px]">
                  “{voiceTranscript}”
                </p>
              ) : voiceError ? (
                <p className="text-xs text-amber-300 max-w-[230px] leading-relaxed">
                  {voiceError}
                </p>
              ) : (
                <p className="text-xs text-neutral-400 max-w-[220px]">
                  Ví dụ: “Chợ Bến Thành” hoặc “Hồ Hoàn Kiếm”
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onScreenChange('map')}
            className="h-9 px-5 rounded-full bg-white/10 hover:bg-white/18 text-xs font-semibold text-white"
          >
            Quay lại
          </button>
        </div>
      )}

      {/* ================= WATCH SETTINGS SCREEN ================= */}
      {screen === 'settings' && !aodMode && (
        <div className="absolute inset-0 z-20 bg-black flex flex-col">
          <div className="pt-5 pb-2 px-12 text-center shrink-0">
            <div className="text-xs font-semibold text-emerald-400">
              Cài đặt GT 3 Pro
            </div>
          </div>

          <div
            ref={scrollContainerRef}
            className="flex-1 overflow-y-auto watch-scroll px-7 pb-14 space-y-2"
          >
            <button
              type="button"
              onClick={() =>
                onUpdateVoiceSettings({ enabled: !voiceSettings.enabled })
              }
              className="w-full rounded-2xl px-3.5 py-2.5 bg-white/[0.06] border border-white/10 flex items-center justify-between text-xs"
            >
              <span className="flex items-center gap-2 text-white font-medium">
                {voiceSettings.enabled ? (
                  <Volume2 className="w-4 h-4 text-emerald-400" />
                ) : (
                  <VolumeX className="w-4 h-4 text-neutral-500" />
                )}
                Giọng nói chỉ đường
              </span>
              <span className={voiceSettings.enabled ? 'text-emerald-400 font-semibold' : 'text-neutral-500'}>
                {voiceSettings.enabled ? 'Bật' : 'Tắt'}
              </span>
            </button>

            <button
              type="button"
              onClick={onToggleMapTheme}
              className="w-full rounded-2xl px-3.5 py-2.5 bg-white/[0.06] border border-white/10 flex items-center justify-between text-xs"
            >
              <span className="flex items-center gap-2 text-white font-medium">
                {mapTheme === 'oled-dark' ? (
                  <Moon className="w-4 h-4 text-sky-400" />
                ) : (
                  <Sun className="w-4 h-4 text-amber-400" />
                )}
                Giao diện bản đồ
              </span>
              <span className="text-neutral-300">
                {mapTheme === 'oled-dark' ? 'AMOLED Tối' : 'Ban ngày'}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                onUpdateVoiceSettings({
                  hapticsEnabled: !voiceSettings.hapticsEnabled,
                })
              }
              className="w-full rounded-2xl px-3.5 py-2.5 bg-white/[0.06] border border-white/10 flex items-center justify-between text-xs"
            >
              <span className="flex items-center gap-2 text-white font-medium">
                <Vibrate className="w-4 h-4 text-emerald-400" />
                Rung cổ tay khi rẽ
              </span>
              <span className={voiceSettings.hapticsEnabled ? 'text-emerald-400 font-semibold' : 'text-neutral-500'}>
                {voiceSettings.hapticsEnabled ? 'Bật' : 'Tắt'}
              </span>
            </button>

            <button
              type="button"
              onClick={onToggleAod}
              className="w-full rounded-2xl px-3.5 py-2.5 bg-white/[0.06] border border-white/10 flex items-center justify-between text-xs"
            >
              <span className="text-white font-medium">Chế độ tiết kiệm AOD</span>
              <span className="text-emerald-400 font-semibold">Thử ngay</span>
            </button>
          </div>

          <div className="absolute bottom-3 left-0 right-0 flex justify-center pointer-events-none">
            <button
              type="button"
              onClick={() => onScreenChange('map')}
              className="pointer-events-auto h-9 px-5 rounded-full bg-neutral-900/95 border border-white/15 text-xs font-semibold text-white shadow-lg"
            >
              Xong
            </button>
          </div>
        </div>
      )}
    </div>
  );

  if (standaloneMode) {
    return (
      <div className="flex flex-col items-center justify-center">
        {watchFace}
      </div>
    );
  }

  return (
    <div className="relative flex items-center justify-center">
      {/* Subtle Top & Bottom Watch Lugs (Huawei Watch GT 3 Pro 46mm Titanium Geometry) */}
      <div
        className="absolute -top-6 w-44 h-12 rounded-t-3xl bg-gradient-to-b from-[#2f343d] to-[#1a1d23] border-t border-x border-white/12 shadow-lg pointer-events-none"
        aria-hidden="true"
      />
      <div
        className="absolute -bottom-6 w-44 h-12 rounded-b-3xl bg-gradient-to-t from-[#2f343d] to-[#1a1d23] border-b border-x border-white/12 shadow-lg pointer-events-none"
        aria-hidden="true"
      />

      {/* Outer Titanium Case */}
      <div className="relative p-[18px] sm:p-[22px] rounded-full titanium-bezel">
        {/* Inner Ceramic Tachymeter Bezel with subtle compass tick marks */}
        <div className="relative p-[10px] rounded-full ceramic-inner-ring">
          {/* Cardinal degree ticks engraved on bezel */}
          <span
            className="absolute top-[2px] left-1/2 -translate-x-1/2 text-[8px] font-mono text-neutral-400 pointer-events-none"
            aria-hidden="true"
          >
            N
          </span>
          <span
            className="absolute bottom-[2px] left-1/2 -translate-x-1/2 text-[8px] font-mono text-neutral-500 pointer-events-none"
            aria-hidden="true"
          >
            S
          </span>
          <span
            className="absolute left-[3px] top-1/2 -translate-y-1/2 text-[8px] font-mono text-neutral-500 pointer-events-none"
            aria-hidden="true"
          >
            W
          </span>
          <span
            className="absolute right-[3px] top-1/2 -translate-y-1/2 text-[8px] font-mono text-neutral-500 pointer-events-none"
            aria-hidden="true"
          >
            E
          </span>

          {watchFace}
        </div>

        {/* Top-Right Interactive Rotating Digital Crown (Huawei GT 3 Pro) */}
        <div className="absolute -right-[18px] top-[24%] flex flex-col items-center z-20">
          <button
            type="button"
            onClick={() => handleCrownRotate('up')}
            className="w-5 h-5 rounded-t-md crown-knurling hover:brightness-125 active:scale-95 transition-all border-t border-r border-white/25"
            title="Xoay núm lên (Phóng to / Cuộn lên)"
            aria-label="Xoay núm lên"
          />
          <button
            type="button"
            onClick={handleCrownPress}
            className="w-6 h-7 crown-knurling hover:brightness-125 active:scale-95 transition-all border-r border-emerald-400/50"
            title="Nhấn núm xoay (Về bản đồ / Định vị GPS)"
            aria-label="Nhấn núm xoay"
          />
          <button
            type="button"
            onClick={() => handleCrownRotate('down')}
            className="w-5 h-5 rounded-b-md crown-knurling hover:brightness-125 active:scale-95 transition-all border-b border-r border-white/20"
            title="Xoay núm xuống (Thu nhỏ / Cuộn xuống)"
            aria-label="Xoay núm xuống"
          />
        </div>

        {/* Bottom-Right Flat ECG / Function Side Button */}
        <button
          type="button"
          onClick={handleSideButtonPress}
          className="absolute -right-[13px] bottom-[25%] w-4 h-14 rounded-r-lg bg-gradient-to-b from-[#6b7280] via-[#3f4550] to-[#23272f] border-y border-r border-white/20 shadow-md hover:brightness-125 active:translate-x-[-1px] transition-all z-20"
          title="Nút chức năng dưới: Chuyển Bản đồ / Mũi tên lớn / Các bước"
          aria-label="Nút chức năng dưới"
        />
      </div>
    </div>
  );
}
