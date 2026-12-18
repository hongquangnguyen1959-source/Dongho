import { useState, type FormEvent } from 'react';
import {
  Bike,
  Bookmark,
  BookmarkPlus,
  Car,
  Footprints,
  LocateFixed,
  Mic,
  Navigation,
  Pause,
  Play,
  RotateCcw,
  Search,
  Trash2,
  Vibrate,
  Volume2,
  VolumeX,
  Watch,
} from 'lucide-react';
import type {
  NavigationRoute,
  PlaceResult,
  RouteStep,
  SavedPlace,
  TransportMode,
  VoiceSettings,
} from '../types/navigation';
import {
  formatDistance,
  formatDuration,
  formatEtaTime,
} from '../services/routingService';
import { ManeuverGlyph } from './ManeuverGlyph';

interface CompanionPanelProps {
  originName: string;
  isUsingLiveGps: boolean;
  gpsStatusMessage: string | null;
  onUseLiveGps: () => void;
  transportMode: TransportMode;
  onTransportModeChange: (mode: TransportMode) => void;
  searchQuery: string;
  onSearchQueryChange: (value: string) => void;
  searchResults: PlaceResult[];
  isSearching: boolean;
  searchError: string | null;
  onSearchSubmit: (query: string) => void;
  onSelectPlace: (place: PlaceResult) => void;
  onStartVoiceSearch: () => void;
  isListeningVoice: boolean;
  route: NavigationRoute | null;
  isLoadingRoute: boolean;
  routeError: string | null;
  isNavigating: boolean;
  isSimulating: boolean;
  simulationSpeed: 1 | 2 | 4;
  onSimulationSpeedChange: (speed: 1 | 2 | 4) => void;
  onToggleSimulation: () => void;
  onRestartSimulation: () => void;
  onStopNavigation: () => void;
  activeStepIndex: number;
  remainingDistance: number;
  remainingDuration: number;
  voiceSettings: VoiceSettings;
  onUpdateVoiceSettings: (patch: Partial<VoiceSettings>) => void;
  onRepeatVoice: () => void;
  onSpeakStep: (step: RouteStep) => void;
  savedPlaces: SavedPlace[];
  onQuickRouteToSaved: (place: SavedPlace) => void;
  onSaveCurrentDestination: () => void;
  onDeleteSavedPlace: (id: string) => void;
  nativeWatchConnected: boolean;
  onOpenWatchConnect: () => void;
}

type CompanionTab = 'route' | 'voice' | 'saved';

export function CompanionPanel({
  originName,
  isUsingLiveGps,
  gpsStatusMessage,
  onUseLiveGps,
  transportMode,
  onTransportModeChange,
  searchQuery,
  onSearchQueryChange,
  searchResults,
  isSearching,
  searchError,
  onSearchSubmit,
  onSelectPlace,
  onStartVoiceSearch,
  isListeningVoice,
  route,
  isLoadingRoute,
  routeError,
  isNavigating,
  isSimulating,
  simulationSpeed,
  onSimulationSpeedChange,
  onToggleSimulation,
  onRestartSimulation,
  onStopNavigation,
  activeStepIndex,
  remainingDistance,
  remainingDuration,
  voiceSettings,
  onUpdateVoiceSettings,
  onRepeatVoice,
  onSpeakStep,
  savedPlaces,
  onQuickRouteToSaved,
  onSaveCurrentDestination,
  onDeleteSavedPlace,
  nativeWatchConnected,
  onOpenWatchConnect,
}: CompanionPanelProps) {
  const [activeTab, setActiveTab] = useState<CompanionTab>('route');

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSearchSubmit(searchQuery);
  };

  const isDestinationAlreadySaved = route
    ? savedPlaces.some(
        (p) =>
          Math.abs(p.location.lat - route.destination.lat) < 0.0005 &&
          Math.abs(p.location.lng - route.destination.lng) < 0.0005,
      )
    : false;

  return (
    <aside className="w-full lg:w-[440px] xl:w-[470px] shrink-0 bg-[#101318] border border-white/[0.08] rounded-3xl flex flex-col overflow-hidden max-h-[calc(100vh-116px)]">
      {/* Companion Header + Mode Selector */}
      <div className="p-5 pb-4 border-b border-white/[0.07] space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-white tracking-tight">
              Điều khiển &amp; Lộ trình
            </h2>
            <p className="text-xs text-neutral-400 mt-0.5">
              Đồng bộ tức thì tới Huawei Watch GT 3 Pro
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenWatchConnect}
              className={`h-9 px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 ${
                nativeWatchConnected
                  ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                  : 'bg-emerald-500 text-black border-emerald-400 hover:bg-emerald-400'
              }`}
            >
              <Watch className="w-3.5 h-3.5" />
              <span>{nativeWatchConnected ? 'GT 3 Pro: OK' : 'Kết nối GT 3 Pro'}</span>
            </button>
            <button
              type="button"
              onClick={onUseLiveGps}
              className={`h-9 px-3 rounded-xl text-xs font-medium flex items-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 ${
                isUsingLiveGps
                  ? 'bg-sky-500/15 border-sky-400/35 text-sky-300'
                  : 'bg-white/[0.04] border-white/10 text-neutral-200 hover:bg-white/[0.09]'
              }`}
            >
              <LocateFixed className="w-3.5 h-3.5" />
              <span>{isUsingLiveGps ? 'GPS bật' : 'GPS'}</span>
            </button>
          </div>
        </div>

        {/* Origin line + GPS feedback */}
        <div className="text-xs text-neutral-400 flex items-center justify-between gap-2">
          <span className="truncate">
            Xuất phát: <strong className="text-neutral-200 font-medium">{originName}</strong>
          </span>
          {gpsStatusMessage && (
            <span className="text-amber-300 shrink-0 text-[11px]">
              {gpsStatusMessage}
            </span>
          )}
        </div>

        {/* Destination Search Form */}
        <form onSubmit={handleFormSubmit} className="relative flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              placeholder="Tìm địa chỉ, quán ăn, bệnh viện..."
              className="w-full h-11 pl-10 pr-10 rounded-xl bg-[#090B0E] border border-white/12 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-emerald-400/60 transition-colors"
            />
            <button
              type="button"
              onClick={onStartVoiceSearch}
              className={`absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
                isListeningVoice
                  ? 'bg-emerald-500 text-black'
                  : 'text-neutral-400 hover:text-emerald-400 hover:bg-white/[0.06]'
              }`}
              title="Nói tên điểm đến"
              aria-label="Nói tên điểm đến"
            >
              <Mic className="w-4 h-4" />
            </button>
          </div>

          <button
            type="submit"
            disabled={isSearching || !searchQuery.trim()}
            className="h-11 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-45 disabled:hover:bg-emerald-500 text-black text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            {isSearching ? 'Đang tìm...' : 'Tìm'}
          </button>
        </form>

        {/* Transport Mode Segmented Control */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#090B0E] border border-white/[0.06]">
          {(
            [
              { id: 'driving', label: 'Xe máy / Ô tô', icon: Car },
              { id: 'cycling', label: 'Xe đạp', icon: Bike },
              { id: 'walking', label: 'Đi bộ', icon: Footprints },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = transportMode === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onTransportModeChange(id)}
                className={`h-9 px-2 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white/[0.11] text-white'
                    : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </div>

        {/* Search Results Dropdown / Error */}
        {searchError && (
          <p className="text-xs text-rose-300">{searchError}</p>
        )}

        {searchResults.length > 0 && (
          <div className="rounded-xl bg-[#090B0E] border border-white/10 divide-y divide-white/[0.06] max-h-48 overflow-y-auto panel-scroll">
            {searchResults.map((place) => (
              <button
                key={place.id}
                type="button"
                onClick={() => onSelectPlace(place)}
                className="w-full px-3.5 py-2.5 text-left hover:bg-white/[0.06] transition-colors flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white truncate">
                    {place.name}
                  </div>
                  <div className="text-[11px] text-neutral-400 truncate mt-0.5">
                    {place.displayName}
                  </div>
                </div>
                <span className="text-[11px] font-semibold text-emerald-400 whitespace-nowrap shrink-0">
                  Dẫn đường
                </span>
              </button>
            ))}
          </div>
        )}

        {/* Companion Sub-Tabs */}
        <div className="flex items-center gap-6 border-t border-white/[0.07] pt-3 -mb-1 text-xs font-medium">
          {(
            [
              { id: 'route', label: 'Lộ trình & Ngã rẽ' },
              { id: 'voice', label: 'Giọng nói & Rung' },
              { id: 'saved', label: `Điểm đã lưu (${savedPlaces.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`pb-2 transition-colors whitespace-nowrap border-b-2 ${
                activeTab === tab.id
                  ? 'border-emerald-400 text-white'
                  : 'border-transparent text-neutral-400 hover:text-neutral-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto panel-scroll p-5 space-y-5">
        {activeTab === 'route' && (
          <>
            {routeError && (
              <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-200">
                {routeError}
              </div>
            )}

            {isLoadingRoute ? (
              <div className="py-10 text-center space-y-2">
                <div className="w-7 h-7 mx-auto rounded-full border-2 border-emerald-400 border-t-transparent animate-spin" />
                <p className="text-xs text-neutral-300">
                  Đang tính toán lộ trình thực tế...
                </p>
              </div>
            ) : route ? (
              <>
                {/* Route Summary & Simulation Controls */}
                <div className="space-y-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white truncate">
                        {route.destinationName}
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-xs text-neutral-400 tabular-nums">
                        <span className="text-emerald-400 font-semibold">
                          {formatDuration(remainingDuration, voiceSettings.language)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {formatDistance(remainingDistance, voiceSettings.language)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">
                          Đến lúc {formatEtaTime(remainingDuration)}
                        </span>
                      </div>
                    </div>

                    {!isDestinationAlreadySaved && (
                      <button
                        type="button"
                        onClick={onSaveCurrentDestination}
                        className="h-8 px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs text-neutral-200 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                        title="Lưu vào danh sách đồng hồ"
                      >
                        <BookmarkPlus className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Lưu</span>
                      </button>
                    )}
                  </div>

                  {/* Interactive Demo Simulator Controls */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={onToggleSimulation}
                      className={`h-10 px-4 rounded-xl text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap ${
                        isSimulating
                          ? 'bg-amber-500/20 text-amber-200 border border-amber-400/35 hover:bg-amber-500/30'
                          : 'bg-emerald-500 text-black hover:bg-emerald-400'
                      }`}
                    >
                      {isSimulating ? (
                        <>
                          <Pause className="w-3.5 h-3.5" />
                          <span>Tạm dừng mô phỏng</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>Chạy mô phỏng + Giọng nói</span>
                        </>
                      )}
                    </button>

                    <div className="flex items-center gap-1 p-1 rounded-xl bg-[#090B0E] border border-white/[0.08]">
                      {([1, 2, 4] as const).map((spd) => (
                        <button
                          key={spd}
                          type="button"
                          onClick={() => onSimulationSpeedChange(spd)}
                          className={`h-8 px-2.5 rounded-lg font-mono text-xs font-semibold transition-colors ${
                            simulationSpeed === spd
                              ? 'bg-white/15 text-white'
                              : 'text-neutral-400 hover:text-white'
                          }`}
                        >
                          {spd}×
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={onRestartSimulation}
                      className="h-10 w-10 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-neutral-300 flex items-center justify-center transition-colors"
                      title="Chạy lại từ đầu"
                      aria-label="Chạy lại từ đầu"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>

                    {isNavigating && (
                      <button
                        type="button"
                        onClick={onStopNavigation}
                        className="h-10 px-3 rounded-xl bg-rose-500/12 hover:bg-rose-500/20 border border-rose-500/25 text-rose-300 text-xs font-medium transition-colors whitespace-nowrap"
                      >
                        Hủy
                      </button>
                    )}
                  </div>
                </div>

                {/* Turn-by-turn steps list */}
                <div className="border-t border-white/[0.07] pt-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-neutral-300">
                      Chi tiết {route.steps.length} chặng rẽ
                    </h3>
                    <button
                      type="button"
                      onClick={onRepeatVoice}
                      className="text-xs text-emerald-400 hover:text-emerald-300 font-medium flex items-center gap-1 transition-colors"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Đọc chặng hiện tại</span>
                    </button>
                  </div>

                  <div className="divide-y divide-white/[0.06]">
                    {route.steps.map((step, idx) => {
                      const isActive = idx === activeStepIndex;
                      const isPassed = idx < activeStepIndex;
                      return (
                        <button
                          key={step.id}
                          type="button"
                          onClick={() => onSpeakStep(step)}
                          className={`w-full py-3 px-2.5 -mx-2.5 rounded-xl text-left flex items-center gap-3 transition-colors ${
                            isActive
                              ? 'bg-emerald-500/12 text-white'
                              : isPassed
                                ? 'text-neutral-500 hover:bg-white/[0.03]'
                                : 'text-neutral-200 hover:bg-white/[0.05]'
                          }`}
                        >
                          <div
                            className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                              isActive
                                ? 'bg-emerald-500 text-black'
                                : 'bg-white/[0.06] text-neutral-200'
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
                            <div className="text-[11px] text-neutral-400 mt-0.5 tabular-nums flex items-center gap-1.5">
                              <span>
                                {formatDistance(step.distanceMeters, voiceSettings.language)}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="truncate">{step.voiceInstruction}</span>
                            </div>
                          </div>
                          <Volume2 className="w-4 h-4 text-neutral-500 shrink-0" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            ) : (
              <div className="py-10 text-center space-y-2">
                <Navigation className="w-8 h-8 text-neutral-600 mx-auto" />
                <p className="text-sm font-medium text-neutral-200">
                  Chưa có lộ trình nào đang mở
                </p>
                <p className="text-xs text-neutral-400 max-w-xs mx-auto leading-relaxed">
                  Nhập điểm đến ở ô tìm kiếm, chạm trực tiếp trên bản đồ đồng hồ, hoặc chọn một điểm nhanh trong tab Điểm đã lưu.
                </p>
              </div>
            )}
          </>
        )}

        {activeTab === 'voice' && (
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-white">
                  Chỉ đường bằng giọng nói
                </h3>
                <p className="text-xs text-neutral-400 mt-0.5">
                  Tự động đọc qua loa GT 3 Pro hoặc tai nghe Bluetooth
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onUpdateVoiceSettings({ enabled: !voiceSettings.enabled })
                }
                className={`h-9 px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                  voiceSettings.enabled
                    ? 'bg-emerald-500 text-black'
                    : 'bg-white/10 text-neutral-300'
                }`}
              >
                {voiceSettings.enabled ? (
                  <>
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>Đang bật</span>
                  </>
                ) : (
                  <>
                    <VolumeX className="w-3.5 h-3.5" />
                    <span>Đang tắt</span>
                  </>
                )}
              </button>
            </div>

            {/* Language */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-neutral-300 block">
                Ngôn ngữ giọng đọc
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'vi-VN', label: 'Tiếng Việt' },
                    { id: 'en-US', label: 'English' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onUpdateVoiceSettings({ language: item.id })}
                    className={`h-10 rounded-xl text-xs font-semibold border transition-colors ${
                      voiceSettings.language === item.id
                        ? 'bg-emerald-500/15 border-emerald-400/45 text-emerald-300'
                        : 'bg-[#090B0E] border-white/10 text-neutral-300 hover:border-white/20'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Speech Rate */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-neutral-300">Tốc độ đọc</span>
                <span className="font-mono text-neutral-400 tabular-nums">
                  {voiceSettings.rate.toFixed(2)}×
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[0.85, 1.0, 1.15].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => onUpdateVoiceSettings({ rate: r })}
                    className={`h-9 rounded-xl text-xs font-medium border transition-colors ${
                      Math.abs(voiceSettings.rate - r) < 0.01
                        ? 'bg-white/12 border-white/25 text-white'
                        : 'bg-[#090B0E] border-white/10 text-neutral-400 hover:text-white'
                    }`}
                  >
                    {r === 0.85 ? 'Chậm rãi' : r === 1.0 ? 'Tiêu chuẩn' : 'Nhanh'}
                  </button>
                ))}
              </div>
            </div>

            {/* Pre-turn announce distance */}
            <div className="space-y-2">
              <span className="text-xs font-medium text-neutral-300 block">
                Báo trước ngã rẽ
              </span>
              <div className="grid grid-cols-3 gap-2">
                {([150, 250, 400] as const).map((dist) => (
                  <button
                    key={dist}
                    type="button"
                    onClick={() =>
                      onUpdateVoiceSettings({ autoAnnounceDistance: dist })
                    }
                    className={`h-9 rounded-xl font-mono text-xs font-semibold border transition-colors tabular-nums ${
                      voiceSettings.autoAnnounceDistance === dist
                        ? 'bg-white/12 border-white/25 text-white'
                        : 'bg-[#090B0E] border-white/10 text-neutral-400 hover:text-white'
                    }`}
                  >
                    {dist} m
                  </button>
                ))}
              </div>
            </div>

            {/* Chimes & GT 3 Pro Haptics */}
            <div className="border-t border-white/[0.07] pt-4 space-y-3">
              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <div>
                  <div className="text-xs font-semibold text-white">
                    Âm chuông báo rẽ (Chime)
                  </div>
                  <div className="text-[11px] text-neutral-400">
                    Phát tiếng ting ngắn trước khi đọc chỉ dẫn
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={voiceSettings.chimesEnabled}
                  onChange={(e) =>
                    onUpdateVoiceSettings({ chimesEnabled: e.target.checked })
                  }
                  className="w-4 h-4 accent-emerald-500 rounded"
                />
              </label>

              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <div>
                  <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                    <Vibrate className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Rung xúc giác GT 3 Pro</span>
                  </div>
                  <div className="text-[11px] text-neutral-400">
                    1 nhịp: Rẽ phải · 2 nhịp: Rẽ trái · 3 nhịp: Tới nơi
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={voiceSettings.hapticsEnabled}
                  onChange={(e) =>
                    onUpdateVoiceSettings({ hapticsEnabled: e.target.checked })
                  }
                  className="w-4 h-4 accent-emerald-500 rounded"
                />
              </label>
            </div>

            <button
              type="button"
              onClick={onRepeatVoice}
              className="w-full h-11 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <Volume2 className="w-4 h-4 text-emerald-400" />
              <span>Nghe thử giọng nói chỉ đường</span>
            </button>
          </div>
        )}

        {activeTab === 'saved' && (
          <div className="space-y-3">
            <p className="text-xs text-neutral-400">
              Các địa điểm lưu tại đây hiển thị ngay trên màn hình tròn đồng hồ để chọn bằng một chạm.
            </p>
            <div className="divide-y divide-white/[0.06]">
              {savedPlaces.map((place) => (
                <div
                  key={place.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onQuickRouteToSaved(place);
                      setActiveTab('route');
                    }}
                    className="flex-1 min-w-0 text-left flex items-center gap-3 group"
                  >
                    <div className="w-9 h-9 rounded-full bg-white/[0.06] group-hover:bg-emerald-500/20 flex items-center justify-center shrink-0 transition-colors">
                      <Bookmark className="w-4 h-4 text-emerald-400" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white group-hover:text-emerald-300 truncate transition-colors">
                        {place.label}
                      </div>
                      <div className="text-[11px] text-neutral-400 truncate mt-0.5">
                        {place.address}
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteSavedPlace(place.id)}
                    className="w-8 h-8 rounded-lg text-neutral-500 hover:text-rose-400 hover:bg-rose-500/10 flex items-center justify-center transition-colors shrink-0"
                    title="Xóa điểm đã lưu"
                    aria-label={`Xóa ${place.label}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
