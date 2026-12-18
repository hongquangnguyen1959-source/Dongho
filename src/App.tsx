import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Maximize2,
  Minimize2,
  Moon,
  Sun,
  Volume2,
} from 'lucide-react';
import type {
  HapticEvent,
  LatLng,
  MapTheme,
  NavigationRoute,
  PlaceResult,
  RouteStep,
  SavedPlace,
  TransportMode,
  VoiceSettings,
  WatchScreen,
} from './types/navigation';
import {
  computeCumulativeDistances,
  computeRoute,
  formatDistance,
  formatDuration,
  formatEtaTime,
  haversineDistance,
  reverseGeocode,
  sampleRouteAtDistance,
  searchPlaces,
} from './services/routingService';
import {
  speakNavigation,
  startVoiceSearch,
  stopSpeaking,
  triggerWatchHaptic,
} from './services/voiceService';
import {
  buildWatchMiniMapPoints,
  isRunningInsideAndroidCompanion,
  pushStopToNativeWatch,
  pushTurnPacketToNativeWatch,
  requestNativeWatchConnection,
  speakViaNativeAndroid,
  subscribeNativeWatchEvents,
  type NativeBridgeStatus,
  type WatchTurnPacket,
} from './services/gtWatchBridge';
import {
  acquireNavigationWakeLock,
  getWatchNotificationPermission,
  pushTurnNotificationToWatch,
  requestWatchNotificationPermission,
  type WatchNotifPermission,
} from './services/watchSyncService';
import { HuaweiWatchGT3Pro } from './components/HuaweiWatchGT3Pro';
import { CompanionPanel } from './components/CompanionPanel';
import { WatchConnectModal } from './components/WatchConnectModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';

const STORAGE_SAVED_KEY = 'gt_nav_pro_saved_places_v1';
const STORAGE_VOICE_KEY = 'gt_nav_pro_voice_settings_v1';

// Default starting point: Nhà thờ Đức Bà Sài Gòn (central Ho Chi Minh City)
const DEFAULT_ORIGIN: LatLng = { lat: 10.779785, lng: 106.699018 };
const DEFAULT_ORIGIN_NAME = 'Nhà thờ Đức Bà, Quận 1';

const DEFAULT_SAVED_PLACES: SavedPlace[] = [
  {
    id: 'ben-thanh',
    label: 'Chợ Bến Thành',
    address: 'Đường Lê Lợi, Phường Bến Thành, Quận 1, TP.HCM',
    location: { lat: 10.772536, lng: 106.698021 },
    tag: 'favorite',
  },
  {
    id: 'bitexco',
    label: 'Tháp Bitexco · Phố đi bộ',
    address: '2 Hải Triều, Bến Nghé, Quận 1, TP.HCM',
    location: { lat: 10.771595, lng: 106.704365 },
    tag: 'work',
  },
  {
    id: 'landmark-81',
    label: 'Landmark 81',
    address: '720A Điện Biên Phủ, Bình Thạnh, TP.HCM',
    location: { lat: 10.795047, lng: 106.721853 },
    tag: 'favorite',
  },
  {
    id: 'hoan-kiem',
    label: 'Hồ Hoàn Kiếm',
    address: 'Quận Hoàn Kiếm, Hà Nội',
    location: { lat: 21.028511, lng: 105.854165 },
    tag: 'favorite',
  },
  {
    id: 'cau-rong',
    label: 'Cầu Rồng Đà Nẵng',
    address: 'Đường Nguyễn Văn Linh, Hải Châu, Đà Nẵng',
    location: { lat: 16.061102, lng: 108.227319 },
    tag: 'favorite',
  },
];

const DEFAULT_VOICE_SETTINGS: VoiceSettings = {
  enabled: true,
  language: 'vi-VN',
  rate: 1.0,
  volume: 1.0,
  chimesEnabled: true,
  hapticsEnabled: true,
  autoAnnounceDistance: 150,
};

function loadSavedPlaces(): SavedPlace[] {
  try {
    const raw = localStorage.getItem(STORAGE_SAVED_KEY);
    if (!raw) return DEFAULT_SAVED_PLACES;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_SAVED_PLACES;
  } catch {
    return DEFAULT_SAVED_PLACES;
  }
}

function loadVoiceSettings(): VoiceSettings {
  try {
    const raw = localStorage.getItem(STORAGE_VOICE_KEY);
    if (!raw) return DEFAULT_VOICE_SETTINGS;
    return { ...DEFAULT_VOICE_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_VOICE_SETTINGS;
  }
}

function classifyTurnHaptic(step: RouteStep): 'right' | 'left' | 'arrive' | 'start' {
  if (step.icon === 'arrive') return 'arrive';
  if (step.icon === 'depart') return 'start';
  if (
    step.icon === 'left' ||
    step.icon === 'slight-left' ||
    step.icon === 'sharp-left' ||
    step.icon === 'uturn'
  ) {
    return 'left';
  }
  return 'right';
}

export default function App() {
  // Display & watch hardware states
  const [standaloneWatchMode, setStandaloneWatchMode] = useState(false);
  const [watchScreen, setWatchScreen] = useState<WatchScreen>('map');
  const [aodMode, setAodMode] = useState(false);
  const [mapTheme, setMapTheme] = useState<MapTheme>('oled-dark');
  const [zoom, setZoom] = useState(16);
  const [followUser, setFollowUser] = useState(true);

  // Location & GPS states
  const [origin, setOrigin] = useState<LatLng>(DEFAULT_ORIGIN);
  const [originName, setOriginName] = useState(DEFAULT_ORIGIN_NAME);
  const [userPosition, setUserPosition] = useState<LatLng>(DEFAULT_ORIGIN);
  const [headingDeg, setHeadingDeg] = useState(180);
  const [isUsingLiveGps, setIsUsingLiveGps] = useState(false);
  const [gpsStatusMessage, setGpsStatusMessage] = useState<string | null>(null);
  const gpsWatchIdRef = useRef<number | null>(null);

  // Search & Saved places
  const [transportMode, setTransportMode] = useState<TransportMode>('driving');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<PlaceResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [savedPlaces, setSavedPlaces] = useState<SavedPlace[]>(loadSavedPlaces);

  // Active Route & Navigation progress
  const [route, setRoute] = useState<NavigationRoute | null>(null);
  const [isLoadingRoute, setIsLoadingRoute] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [isNavigating, setIsNavigating] = useState(false);
  const [isSimulating, setIsSimulating] = useState(false);
  const [simulationSpeed, setSimulationSpeed] = useState<1 | 2 | 4>(2);
  const [traveledMeters, setTraveledMeters] = useState(0);
  const [traveledSegmentIndex, setTraveledSegmentIndex] = useState(0);

  // Voice & Haptics
  const [voiceSettings, setVoiceSettings] = useState<VoiceSettings>(loadVoiceSettings);
  const [lastSpokenText, setLastSpokenText] = useState<string>(
    'Sẵn sàng dẫn đường bằng giọng nói tiếng Việt trên Huawei Watch GT 3 Pro.',
  );
  const [lastHaptic, setLastHaptic] = useState<HapticEvent | null>(null);
  const [isListeningVoice, setIsListeningVoice] = useState(false);
  const [voiceTranscript, setVoiceTranscript] = useState('');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const stopVoiceRecRef = useRef<(() => void) | null>(null);
  const announcedKeysRef = useRef<Set<string>>(new Set());

  // Huawei Watch GT 3 Pro Native Wear Engine Bridge, Notification Mirroring & Bluetooth State
  const [connectModalOpen, setConnectModalOpen] = useState(false);
  const [bridgeStatus, setBridgeStatus] = useState<NativeBridgeStatus>(() => ({
    isNativeHost: isRunningInsideAndroidCompanion(),
    connected: false,
    deviceName: null,
    message: '',
  }));
  const [notifPermission, setNotifPermission] = useState<WatchNotifPermission>(
    () => getWatchNotificationPermission(),
  );
  const [watchMirrorEnabled, setWatchMirrorEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('gt_nav_watch_mirror') === '1';
    } catch {
      return false;
    }
  });
  const [detectedBluetoothWatch, setDetectedBluetoothWatch] = useState<
    string | null
  >(null);

  useEffect(() => {
    const unsubscribe = subscribeNativeWatchEvents((patch) => {
      setBridgeStatus((prev) => ({ ...prev, ...patch }));
    });
    if (isRunningInsideAndroidCompanion()) {
      requestNativeWatchConnection();
    }
    return unsubscribe;
  }, []);

  // Keep phone screen awake while actively navigating
  useEffect(() => {
    if (!isNavigating) return;
    let releaseLock: (() => void) | null = null;
    let active = true;
    acquireNavigationWakeLock().then((release) => {
      if (!active) {
        release?.();
      } else {
        releaseLock = release;
      }
    });
    return () => {
      active = false;
      releaseLock?.();
    };
  }, [isNavigating]);

  const handleToggleWatchMirror = useCallback(async () => {
    if (watchMirrorEnabled && notifPermission === 'granted') {
      setWatchMirrorEnabled(false);
      try {
        localStorage.setItem('gt_nav_watch_mirror', '0');
      } catch {
        // Ignore storage errors
      }
      return;
    }
    const perm = await requestWatchNotificationPermission();
    setNotifPermission(perm);
    if (perm === 'granted') {
      setWatchMirrorEnabled(true);
      try {
        localStorage.setItem('gt_nav_watch_mirror', '1');
      } catch {
        // Ignore storage errors
      }
    }
  }, [watchMirrorEnabled, notifPermission]);

  // Persist saved places & voice settings
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SAVED_KEY, JSON.stringify(savedPlaces));
    } catch {
      // Ignore quota errors
    }
  }, [savedPlaces]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_VOICE_KEY, JSON.stringify(voiceSettings));
    } catch {
      // Ignore quota errors
    }
  }, [voiceSettings]);

  // Precompute cumulative distances for the active route polyline
  const cumulativeDistances = useMemo(
    () => (route ? computeCumulativeDistances(route.polyline) : [0]),
    [route],
  );

  const totalPolylineDistance = useMemo(() => {
    if (!route) return 0;
    const computed = cumulativeDistances[cumulativeDistances.length - 1] ?? 0;
    return computed > 0 ? computed : route.totalDistanceMeters;
  }, [route, cumulativeDistances]);

  // Determine active maneuver step & distance countdown to next turn
  const { activeStepIndex, distanceToNextTurn, remainingDistance, remainingDuration, progressRatio } =
    useMemo(() => {
      if (!route || route.steps.length === 0) {
        return {
          activeStepIndex: 0,
          distanceToNextTurn: 0,
          remainingDistance: 0,
          remainingDuration: 0,
          progressRatio: 0,
        };
      }

      const ratio =
        totalPolylineDistance > 0
          ? Math.min(1, Math.max(0, traveledMeters / totalPolylineDistance))
          : 0;
      const remDist = Math.max(0, totalPolylineDistance - traveledMeters);
      const remDur = Math.max(0, route.totalDurationSeconds * (1 - ratio));

      // Find the first upcoming maneuver whose cumulative polyline distance is ahead of traveledMeters
      let nextIdx = route.steps.length - 1;
      for (let i = 1; i < route.steps.length; i++) {
        const stepDistOnPoly =
          cumulativeDistances[route.steps[i].polylineIndex] ?? totalPolylineDistance;
        if (stepDistOnPoly > traveledMeters + 12) {
          nextIdx = i;
          break;
        }
      }

      const targetDistOnPoly =
        cumulativeDistances[route.steps[nextIdx].polylineIndex] ?? totalPolylineDistance;
      const distToTurn = Math.max(0, targetDistOnPoly - traveledMeters);

      return {
        activeStepIndex: nextIdx,
        distanceToNextTurn: distToTurn,
        remainingDistance: remDist,
        remainingDuration: remDur,
        progressRatio: ratio,
      };
    }, [route, cumulativeDistances, totalPolylineDistance, traveledMeters]);

  // Build live P2P packet (including heading-up mini-map polyline) for Huawei Watch GT 3 Pro
  const latestWatchPacket: WatchTurnPacket | null = useMemo(() => {
    if (!route || !isNavigating || route.steps.length === 0) return null;
    const step = route.steps[Math.min(activeStepIndex, route.steps.length - 1)];
    const nextStep =
      activeStepIndex + 1 < route.steps.length
        ? route.steps[activeStepIndex + 1]
        : null;
    const miniMap = buildWatchMiniMapPoints(
      route.polyline,
      userPosition,
      headingDeg,
      traveledSegmentIndex,
    );
    return {
      type: 'nav_update',
      icon: step.icon,
      distanceText: formatDistance(distanceToNextTurn, voiceSettings.language),
      streetName: step.streetName,
      nextTurn: nextStep ? nextStep.instruction : '',
      remainingDuration: formatDuration(remainingDuration, voiceSettings.language),
      remainingDistance: formatDistance(remainingDistance, voiceSettings.language),
      etaClock: formatEtaTime(remainingDuration),
      progress: Number(progressRatio.toFixed(3)),
      headingDeg: Math.round(headingDeg),
      miniMap,
      haptic: lastHaptic?.pattern,
      hapticId: lastHaptic?.id,
    };
  }, [
    route,
    isNavigating,
    activeStepIndex,
    distanceToNextTurn,
    remainingDuration,
    remainingDistance,
    progressRatio,
    voiceSettings.language,
    lastHaptic,
    userPosition,
    headingDeg,
    traveledSegmentIndex,
  ]);

  const lastSentPacketKeyRef = useRef<string>('');
  const lastMirroredTurnKeyRef = useRef<string>('');
  useEffect(() => {
    if (!latestWatchPacket) return;
    const key = `${latestWatchPacket.icon}|${latestWatchPacket.distanceText}|${latestWatchPacket.streetName}|${latestWatchPacket.hapticId ?? 0}`;
    if (bridgeStatus.isNativeHost && key !== lastSentPacketKeyRef.current) {
      lastSentPacketKeyRef.current = key;
      pushTurnPacketToNativeWatch(latestWatchPacket);
    }

    // Mirror crisp turn alerts to Huawei Watch GT 3 Pro via Huawei Health Notification sync
    if (
      watchMirrorEnabled &&
      notifPermission === 'granted' &&
      latestWatchPacket.hapticId &&
      String(latestWatchPacket.hapticId) !== lastMirroredTurnKeyRef.current
    ) {
      lastMirroredTurnKeyRef.current = String(latestWatchPacket.hapticId);
      pushTurnNotificationToWatch(latestWatchPacket);
    }
  }, [
    latestWatchPacket,
    bridgeStatus.isNativeHost,
    watchMirrorEnabled,
    notifPermission,
  ]);

  const emitHapticAndVoice = useCallback(
    (
      spokenText: string,
      pattern: 'right' | 'left' | 'arrive' | 'start',
      silentSpeak = false,
    ) => {
      setLastSpokenText(spokenText);
      const hapticLabel =
        pattern === 'right'
          ? '1 rung · Rẽ phải'
          : pattern === 'left'
            ? '2 rung · Rẽ trái'
            : pattern === 'arrive'
              ? '3 rung · Đến nơi'
              : 'Rung bắt đầu';

      if (voiceSettings.hapticsEnabled) {
        triggerWatchHaptic(pattern, true);
        setLastHaptic({ id: Date.now(), pattern, label: hapticLabel });
      }
      if (!silentSpeak) {
        if (!speakViaNativeAndroid(spokenText)) {
          speakNavigation(spokenText, voiceSettings, pattern);
        }
      }
    },
    [voiceSettings],
  );

  // Build route from current origin to target destination
  const startRouteTo = useCallback(
    async (
      destination: LatLng,
      destinationName: string,
      options?: { modeOverride?: TransportMode; announce?: boolean; fromOrigin?: LatLng; fromOriginName?: string },
    ) => {
      const activeMode = options?.modeOverride ?? transportMode;
      const startCoords = options?.fromOrigin ?? origin;
      const startLabel = options?.fromOriginName ?? originName;

      setIsLoadingRoute(true);
      setRouteError(null);
      setIsSimulating(false);
      announcedKeysRef.current.clear();

      try {
        const computed = await computeRoute(
          startCoords,
          destination,
          activeMode,
          startLabel,
          destinationName,
          voiceSettings.language,
        );
        setRoute(computed);
        setIsNavigating(true);
        setTraveledMeters(0);
        setTraveledSegmentIndex(0);
        setUserPosition(computed.polyline[0] ?? startCoords);
        if (computed.polyline.length > 1) {
          const initialSample = sampleRouteAtDistance(computed.polyline, 1);
          setHeadingDeg(initialSample.bearing);
        }
        setFollowUser(true);
        setWatchScreen('map');
        setSearchResults([]);

        const firstInstruction =
          computed.steps[1]?.voiceInstruction ||
          computed.steps[0]?.voiceInstruction ||
          `Bắt đầu dẫn đường tới ${destinationName}`;

        const introMessage =
          voiceSettings.language === 'vi-VN'
            ? `Bắt đầu dẫn đường đến ${destinationName}, quãng đường ${formatDistance(computed.totalDistanceMeters, 'vi-VN')}. ${firstInstruction}`
            : `Starting navigation to ${destinationName}, ${formatDistance(computed.totalDistanceMeters, 'en-US')}. ${firstInstruction}`;

        if (options?.announce !== false) {
          emitHapticAndVoice(introMessage, 'start', false);
        } else {
          setLastSpokenText(introMessage);
        }
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Không thể tải lộ trình lúc này. Vui lòng thử lại.';
        setRouteError(msg);
      } finally {
        setIsLoadingRoute(false);
      }
    },
    [origin, originName, transportMode, voiceSettings.language, emitHapticAndVoice],
  );

  // Load initial real OSRM route (Nhà thờ Đức Bà -> Chợ Bến Thành) on first render without auto-speaking before gesture
  const initialLoadedRef = useRef(false);
  useEffect(() => {
    if (initialLoadedRef.current) return;
    initialLoadedRef.current = true;
    const firstPreset = DEFAULT_SAVED_PLACES[0];
    startRouteTo(firstPreset.location, firstPreset.label, { announce: false });
  }, [startRouteTo]);

  // Automatic turn-by-turn voice announcements during active navigation / simulation
  useEffect(() => {
    if (!route || !isNavigating || !isSimulating) return;
    const step = route.steps[activeStepIndex];
    if (!step) return;

    const pattern = classifyTurnHaptic(step);

    // 1. Advance warning (e.g. 150m / 250m / 400m before maneuver)
    const preKey = `pre-${step.id}`;
    if (
      distanceToNextTurn <= voiceSettings.autoAnnounceDistance &&
      distanceToNextTurn > 55 &&
      !announcedKeysRef.current.has(preKey)
    ) {
      announcedKeysRef.current.add(preKey);
      const distLabel = formatDistance(distanceToNextTurn, voiceSettings.language);
      const text =
        voiceSettings.language === 'vi-VN'
          ? `Sau ${distLabel}, ${step.voiceInstruction.toLowerCase()}`
          : `In ${distLabel}, ${step.voiceInstruction}`;
      emitHapticAndVoice(text, pattern);
    }

    // 2. Immediate maneuver cue (<= 35m)
    const nowKey = `now-${step.id}`;
    if (distanceToNextTurn <= 35 && !announcedKeysRef.current.has(nowKey)) {
      announcedKeysRef.current.add(nowKey);
      emitHapticAndVoice(step.voiceInstruction, pattern);
    }
  }, [
    route,
    isNavigating,
    isSimulating,
    activeStepIndex,
    distanceToNextTurn,
    voiceSettings.autoAnnounceDistance,
    voiceSettings.language,
    emitHapticAndVoice,
  ]);

  // Real-time Route Simulation loop along actual OSRM street coordinates
  useEffect(() => {
    if (!isSimulating || !route || route.polyline.length < 2) return;

    // Base realistic speed in meters per second
    const baseSpeedMps =
      route.mode === 'walking' ? 2.2 : route.mode === 'cycling' ? 5.5 : 10.5;
    const tickMs = 250;
    const metersPerTick = baseSpeedMps * simulationSpeed * (tickMs / 1000);

    const timer = window.setInterval(() => {
      setTraveledMeters((prev) => {
        const next = prev + metersPerTick;
        const sample = sampleRouteAtDistance(route.polyline, next);
        setUserPosition(sample.position);
        setHeadingDeg(sample.bearing);
        setTraveledSegmentIndex(sample.segmentIndex);

        if (sample.completed || next >= totalPolylineDistance) {
          setIsSimulating(false);
          const arrivalKey = 'arrived-final';
          if (!announcedKeysRef.current.has(arrivalKey)) {
            announcedKeysRef.current.add(arrivalKey);
            const arrivedText =
              voiceSettings.language === 'vi-VN'
                ? `Bạn đã đến ${route.destinationName}. Kết thúc hành trình.`
                : `You have arrived at ${route.destinationName}.`;
            emitHapticAndVoice(arrivedText, 'arrive');
          }
          return totalPolylineDistance;
        }
        return next;
      });
    }, tickMs);

    return () => window.clearInterval(timer);
  }, [
    isSimulating,
    route,
    simulationSpeed,
    totalPolylineDistance,
    voiceSettings.language,
    emitHapticAndVoice,
  ]);

  // Cleanup GPS watcher & speech recognition on unmount
  useEffect(() => {
    return () => {
      if (gpsWatchIdRef.current !== null && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(gpsWatchIdRef.current);
      }
      stopVoiceRecRef.current?.();
      stopSpeaking();
    };
  }, []);

  // Activate real GPS tracking
  const handleUseLiveGps = () => {
    if (!('geolocation' in navigator)) {
      setGpsStatusMessage('Thiết bị không hỗ trợ GPS.');
      return;
    }

    if (isUsingLiveGps && gpsWatchIdRef.current !== null) {
      navigator.geolocation.clearWatch(gpsWatchIdRef.current);
      gpsWatchIdRef.current = null;
      setIsUsingLiveGps(false);
      setGpsStatusMessage(null);
      return;
    }

    setGpsStatusMessage('Đang định vị GPS...');
    setIsSimulating(false);

    gpsWatchIdRef.current = navigator.geolocation.watchPosition(
      async (pos) => {
        const nextLoc: LatLng = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        setIsUsingLiveGps(true);
        setGpsStatusMessage(null);
        setOrigin(nextLoc);
        setUserPosition(nextLoc);
        if (typeof pos.coords.heading === 'number' && Number.isFinite(pos.coords.heading)) {
          setHeadingDeg(pos.coords.heading);
        }
        setFollowUser(true);

        // Update progress along active route if navigating with real GPS
        if (route) {
          let bestIdx = 0;
          let bestDist = Infinity;
          for (let i = 0; i < route.polyline.length; i++) {
            const d = haversineDistance(route.polyline[i], nextLoc);
            if (d < bestDist) {
              bestDist = d;
              bestIdx = i;
            }
          }
          setTraveledSegmentIndex(bestIdx);
          setTraveledMeters(cumulativeDistances[bestIdx] ?? 0);
        }

        const label = await reverseGeocode(nextLoc);
        setOriginName(label);
      },
      () => {
        setGpsStatusMessage('Chưa cấp quyền vị trí GPS.');
        setIsUsingLiveGps(false);
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 },
    );
  };

  // Search OpenStreetMap Nominatim
  const handleSearchSubmit = async (query: string) => {
    const trimmed = query.trim();
    if (!trimmed) return;
    setIsSearching(true);
    setSearchError(null);
    try {
      const results = await searchPlaces(trimmed, userPosition);
      setSearchResults(results);
      if (results.length === 0) {
        setSearchError(`Không tìm thấy địa điểm nào cho “${trimmed}”.`);
      }
    } catch (err) {
      setSearchError(
        err instanceof Error ? err.message : 'Lỗi kết nối tìm kiếm địa điểm.',
      );
    } finally {
      setIsSearching(false);
    }
  };

  // Voice search (both from watch mic and companion mic)
  const handleTriggerVoiceSearch = () => {
    if (isListeningVoice) {
      stopVoiceRecRef.current?.();
      setIsListeningVoice(false);
      return;
    }
    setVoiceError(null);
    setVoiceTranscript('');
    setIsListeningVoice(true);

    stopVoiceRecRef.current = startVoiceSearch(
      voiceSettings.language,
      async (transcript) => {
        setVoiceTranscript(transcript);
        setSearchQuery(transcript);
        try {
          const results = await searchPlaces(transcript, userPosition);
          if (results.length > 0) {
            await startRouteTo(results[0].location, results[0].name, {
              announce: true,
            });
          } else {
            setVoiceError(`Không tìm thấy “${transcript}”.`);
          }
        } catch {
          setVoiceError('Không thể tìm kiếm điểm đến lúc này.');
        }
      },
      (errMessage) => {
        setVoiceError(errMessage);
      },
      () => {
        setIsListeningVoice(false);
      },
    );
  };

  // Tap directly on circular watch map to route to any point
  const handleMapTap = async (location: LatLng) => {
    if (isSimulating) return;
    const placeName = await reverseGeocode(location);
    await startRouteTo(location, placeName, { announce: true });
  };

  // Switch transport mode & recompute active route automatically
  const handleTransportModeChange = (mode: TransportMode) => {
    setTransportMode(mode);
    if (route) {
      startRouteTo(route.destination, route.destinationName, {
        modeOverride: mode,
        announce: false,
      });
    }
  };

  // Repeat current turn instruction via TTS
  const handleRepeatVoice = () => {
    if (route && route.steps.length > 0) {
      const step = route.steps[Math.min(activeStepIndex, route.steps.length - 1)];
      const distText = formatDistance(distanceToNextTurn, voiceSettings.language);
      const phrase =
        step.icon === 'arrive'
          ? step.voiceInstruction
          : voiceSettings.language === 'vi-VN'
            ? `Sau ${distText}, ${step.voiceInstruction.toLowerCase()}`
            : `In ${distText}, ${step.voiceInstruction}`;
      emitHapticAndVoice(phrase, classifyTurnHaptic(step));
    } else {
      const demoPhrase =
        voiceSettings.language === 'vi-VN'
          ? 'Chỉ đường giọng nói tiếng Việt trên đồng hồ Huawei Watch GT 3 Pro đã sẵn sàng.'
          : 'Voice navigation on Huawei Watch GT 3 Pro is ready.';
      emitHapticAndVoice(demoPhrase, 'start');
    }
  };

  const handleSpeakStep = (step: RouteStep) => {
    emitHapticAndVoice(step.voiceInstruction, classifyTurnHaptic(step));
  };

  const handleStopNavigation = () => {
    setIsSimulating(false);
    setIsNavigating(false);
    setRoute(null);
    setTraveledMeters(0);
    setTraveledSegmentIndex(0);
    stopSpeaking();
    pushStopToNativeWatch();
    setWatchScreen('map');
    setLastSpokenText('Đã dừng dẫn đường.');
  };

  const handleRestartSimulation = () => {
    if (!route) return;
    announcedKeysRef.current.clear();
    setTraveledMeters(0);
    setTraveledSegmentIndex(0);
    setUserPosition(route.polyline[0] ?? origin);
    setFollowUser(true);
    setIsSimulating(true);
    const firstCue =
      route.steps[1]?.voiceInstruction || route.steps[0]?.voiceInstruction || 'Bắt đầu di chuyển';
    emitHapticAndVoice(firstCue, 'start');
  };

  const handleToggleSimulation = () => {
    if (!route) return;
    if (isSimulating) {
      setIsSimulating(false);
      stopSpeaking();
      return;
    }
    if (traveledMeters >= totalPolylineDistance - 5) {
      handleRestartSimulation();
      return;
    }
    setFollowUser(true);
    setIsSimulating(true);
    const step = route.steps[Math.min(activeStepIndex, route.steps.length - 1)];
    if (step) {
      const distText = formatDistance(distanceToNextTurn, voiceSettings.language);
      const msg =
        voiceSettings.language === 'vi-VN'
          ? `Tiếp tục hành trình. Sau ${distText}, ${step.voiceInstruction.toLowerCase()}`
          : `Resuming route. In ${distText}, ${step.voiceInstruction}`;
      emitHapticAndVoice(msg, 'start');
    }
  };

  const handleSaveCurrentDestination = () => {
    if (!route) return;
    const next: SavedPlace = {
      id: `saved-${Date.now()}`,
      label: route.destinationName,
      address: `${route.destination.lat.toFixed(4)}, ${route.destination.lng.toFixed(4)}`,
      location: route.destination,
      tag: 'favorite',
    };
    setSavedPlaces((prev) => [next, ...prev]);
  };

  const handleDeleteSavedPlace = (id: string) => {
    setSavedPlaces((prev) => prev.filter((p) => p.id !== id));
  };

  const handleUpdateVoiceSettings = (patch: Partial<VoiceSettings>) => {
    setVoiceSettings((prev) => ({ ...prev, ...patch }));
  };

  return (
    <div className="min-h-screen bg-[#090B0E] text-[#F4F6F8] flex flex-col overflow-x-hidden">
      {/* Clean 3-Zone Top Bar */}
      <header className="h-16 px-5 lg:px-8 border-b border-white/[0.07] flex items-center justify-between gap-8 shrink-0 bg-[#090B0E]/95 backdrop-blur-md sticky top-0 z-40">
        {/* Zone 1: Single-line Brand Wordmark */}
        <a
          href="#watch-stage"
          className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
        >
          GT Nav Pro
        </a>

        {/* Zone 2: Concise single-line watch view links */}
        <nav
          aria-label="Màn hình đồng hồ"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-neutral-400"
        >
          {(
            [
              { id: 'map', label: 'Bản đồ' },
              { id: 'turn', label: 'Chỉ dẫn lớn' },
              { id: 'steps', label: 'Ngã rẽ' },
              { id: 'saved', label: 'Điểm lưu' },
              { id: 'settings', label: 'Cài đặt' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setAodMode(false);
                setWatchScreen(item.id);
              }}
              className={`whitespace-nowrap shrink-0 transition-colors ${
                watchScreen === item.id && !aodMode
                  ? 'text-white'
                  : 'hover:text-neutral-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: Single Primary Action — Install PWA onto Device */}
        <div className="shrink-0">
          <PWAInstallButton variant="header" />
        </div>
      </header>

      {/* Main Content Stage */}
      <main
        id="watch-stage"
        className={`flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 flex ${
          standaloneWatchMode
            ? 'flex-col items-center justify-center gap-5'
            : 'flex-col lg:flex-row items-center lg:items-stretch justify-between gap-8 lg:gap-10'
        }`}
      >
        {/* Left / Center Focal Anchor: Huawei Watch GT 3 Pro Interactive Stage */}
        <section className="flex-1 w-full flex flex-col items-center justify-center gap-6">
          {!standaloneWatchMode && (
            <div className="text-center space-y-1.5 max-w-lg">
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white [text-wrap:balance]">
                Dẫn đường giọng nói cho Huawei Watch GT 3 Pro
              </h1>
              <p className="text-xs sm:text-sm text-neutral-400">
                Màn hình tròn 466×466 AMOLED · Cuộn chuột hoặc xoay núm phải để phóng to bản đồ
              </p>
            </div>
          )}

          {/* Watch Hardware & Live Circular Screen */}
          <div className="py-4">
            <HuaweiWatchGT3Pro
              standaloneMode={standaloneWatchMode}
              screen={watchScreen}
              onScreenChange={(next) => {
                setAodMode(false);
                setWatchScreen(next);
              }}
              aodMode={aodMode}
              onToggleAod={() => setAodMode((prev) => !prev)}
              mapTheme={mapTheme}
              onToggleMapTheme={() =>
                setMapTheme((prev) =>
                  prev === 'oled-dark' ? 'daylight' : 'oled-dark',
                )
              }
              userPosition={userPosition}
              headingDeg={headingDeg}
              zoom={zoom}
              onZoomChange={setZoom}
              followUser={followUser}
              onRecenter={() => setFollowUser(true)}
              onUserDragMap={() => setFollowUser(false)}
              onMapTap={handleMapTap}
              route={route}
              isNavigating={isNavigating}
              isSimulating={isSimulating}
              onToggleSimulation={handleToggleSimulation}
              onStopNavigation={handleStopNavigation}
              activeStepIndex={activeStepIndex}
              distanceToNextTurn={distanceToNextTurn}
              remainingDistance={remainingDistance}
              remainingDuration={remainingDuration}
              progressRatio={progressRatio}
              traveledSegmentIndex={traveledSegmentIndex}
              voiceSettings={voiceSettings}
              onUpdateVoiceSettings={handleUpdateVoiceSettings}
              onRepeatVoice={handleRepeatVoice}
              onSpeakStep={handleSpeakStep}
              isListeningVoice={isListeningVoice}
              voiceTranscript={voiceTranscript}
              voiceError={voiceError}
              onTriggerVoiceSearch={handleTriggerVoiceSearch}
              savedPlaces={savedPlaces}
              onQuickRouteToSaved={(place) =>
                startRouteTo(place.location, place.label, { announce: true })
              }
              isLoadingRoute={isLoadingRoute}
              lastHaptic={lastHaptic}
            />
          </div>

          {/* Live Voice Caption & Hardware Quick Strip */}
          <div className="w-full max-w-md space-y-3">
            <div className="rounded-2xl bg-[#101318] border border-white/[0.08] px-4 py-3 flex items-center gap-3">
              <button
                type="button"
                onClick={handleRepeatVoice}
                className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25 flex items-center justify-center shrink-0 transition-colors"
                title="Đọc lại câu chỉ dẫn"
                aria-label="Đọc lại câu chỉ dẫn"
              >
                <Volume2 className="w-4 h-4" />
              </button>
              <div className="min-w-0 flex-1">
                <div className="text-[11px] text-neutral-400 flex items-center gap-2">
                  <span>Giọng nói chỉ đường</span>
                  {lastHaptic && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-emerald-400">{lastHaptic.label}</span>
                    </>
                  )}
                </div>
                <p className="text-xs sm:text-sm text-neutral-100 font-medium truncate mt-0.5">
                  {lastSpokenText}
                </p>
              </div>
            </div>

            {/* Quick Watch Hardware Bar */}
            <div className="flex items-center justify-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  setAodMode(false);
                  setWatchScreen((prev) => (prev === 'map' ? 'turn' : 'map'));
                }}
                className="h-9 px-3.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-xs font-medium text-neutral-200 transition-colors whitespace-nowrap"
              >
                {watchScreen === 'turn' ? 'Xem bản đồ' : 'Mũi tên lớn (G-Nav)'}
              </button>

              <button
                type="button"
                onClick={() =>
                  setMapTheme((prev) =>
                    prev === 'oled-dark' ? 'daylight' : 'oled-dark',
                  )
                }
                className="h-9 px-3.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-xs font-medium text-neutral-200 flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                {mapTheme === 'oled-dark' ? (
                  <>
                    <Sun className="w-3.5 h-3.5 text-amber-400" />
                    <span>Bản đồ sáng</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-3.5 h-3.5 text-sky-400" />
                    <span>AMOLED tối</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setAodMode((prev) => !prev)}
                className={`h-9 px-3.5 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap ${
                  aodMode
                    ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                    : 'bg-white/[0.05] hover:bg-white/[0.1] border-white/[0.08] text-neutral-200'
                }`}
              >
                {aodMode ? 'Tắt AOD' : 'Thử màn hình AOD'}
              </button>

              <button
                type="button"
                onClick={() => setStandaloneWatchMode((prev) => !prev)}
                className="h-9 px-3.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-xs font-medium text-neutral-200 flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                {standaloneWatchMode ? (
                  <>
                    <Minimize2 className="w-3.5 h-3.5" />
                    <span>Hiện bảng điều khiển</span>
                  </>
                ) : (
                  <>
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span>Toàn màn hình đồng hồ</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </section>

        {/* Right Companion Panel (hidden in pure standalone circular watch mode) */}
        {!standaloneWatchMode && (
          <CompanionPanel
            originName={originName}
            isUsingLiveGps={isUsingLiveGps}
            gpsStatusMessage={gpsStatusMessage}
            onUseLiveGps={handleUseLiveGps}
            transportMode={transportMode}
            onTransportModeChange={handleTransportModeChange}
            searchQuery={searchQuery}
            onSearchQueryChange={setSearchQuery}
            searchResults={searchResults}
            isSearching={isSearching}
            searchError={searchError}
            onSearchSubmit={handleSearchSubmit}
            onSelectPlace={(place) =>
              startRouteTo(place.location, place.name, { announce: true })
            }
            onStartVoiceSearch={() => {
              setWatchScreen('voice');
              handleTriggerVoiceSearch();
            }}
            isListeningVoice={isListeningVoice}
            route={route}
            isLoadingRoute={isLoadingRoute}
            routeError={routeError}
            isNavigating={isNavigating}
            isSimulating={isSimulating}
            simulationSpeed={simulationSpeed}
            onSimulationSpeedChange={setSimulationSpeed}
            onToggleSimulation={handleToggleSimulation}
            onRestartSimulation={handleRestartSimulation}
            onStopNavigation={handleStopNavigation}
            activeStepIndex={activeStepIndex}
            remainingDistance={remainingDistance}
            remainingDuration={remainingDuration}
            voiceSettings={voiceSettings}
            onUpdateVoiceSettings={handleUpdateVoiceSettings}
            onRepeatVoice={handleRepeatVoice}
            onSpeakStep={handleSpeakStep}
            savedPlaces={savedPlaces}
            onQuickRouteToSaved={(place) =>
              startRouteTo(place.location, place.label, { announce: true })
            }
            onSaveCurrentDestination={handleSaveCurrentDestination}
            onDeleteSavedPlace={handleDeleteSavedPlace}
            nativeWatchConnected={
              bridgeStatus.connected ||
              (watchMirrorEnabled && notifPermission === 'granted')
            }
            onOpenWatchConnect={() => setConnectModalOpen(true)}
          />
        )}
      </main>

      <WatchConnectModal
        open={connectModalOpen}
        onClose={() => setConnectModalOpen(false)}
        bridgeStatus={bridgeStatus}
        onConnectNativeWatch={() => requestNativeWatchConnection()}
        latestPacket={latestWatchPacket}
        watchMirrorEnabled={watchMirrorEnabled}
        notifPermission={notifPermission}
        onToggleWatchMirror={handleToggleWatchMirror}
        detectedBluetoothWatch={detectedBluetoothWatch}
        onBluetoothWatchDetected={setDetectedBluetoothWatch}
      />

      <OfflineIndicator />
    </div>
  );
}
