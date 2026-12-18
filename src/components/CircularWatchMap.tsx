import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { LatLng, MapTheme, NavigationRoute } from '../types/navigation';

interface CircularWatchMapProps {
  center: LatLng;
  headingDeg: number;
  zoom: number;
  theme: MapTheme;
  route: NavigationRoute | null;
  traveledSegmentIndex: number;
  followUser: boolean;
  onUserDrag: () => void;
  onZoomChange: (newZoom: number) => void;
  onMapTap: (location: LatLng) => void;
}

// Primary crisp street map (CartoDB Voyager: rich roads, parks, rivers, Vietnamese street names)
// Styled with high-visibility Night Navigation filter in `oled-dark` mode, and crisp daylight in `daylight` mode.
const PRIMARY_TILE_URL =
  'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';

// Automatic fallback if CartoDB is unreachable on a restricted network
const FALLBACK_TILE_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}';

function createUserHeadingIcon(headingDeg: number): L.DivIcon {
  return L.divIcon({
    className: 'gt-user-marker',
    iconSize: [42, 42],
    iconAnchor: [21, 21],
    html: `
      <div style="width:42px;height:42px;display:flex;align-items:center;justify-content:center;position:relative;">
        <div style="position:absolute;inset:2px;border-radius:9999px;background:rgba(56,189,248,0.26);border:2px solid rgba(56,189,248,0.65);"></div>
        <svg width="26" height="26" viewBox="0 0 28 28" style="transform:rotate(${headingDeg}deg);transition:transform 260ms cubic-bezier(0.16,1,0.3,1);filter:drop-shadow(0 2px 5px rgba(0,0,0,0.75));">
          <path d="M14 2L24 24L14 19.2L4 24L14 2Z" fill="#0EA5E9" stroke="#FFFFFF" stroke-width="2.2" stroke-linejoin="round"/>
        </svg>
      </div>
    `,
  });
}

function createDestinationIcon(): L.DivIcon {
  return L.divIcon({
    className: 'gt-dest-marker',
    iconSize: [30, 38],
    iconAnchor: [15, 36],
    html: `
      <svg width="30" height="38" viewBox="0 0 28 36" style="filter:drop-shadow(0 3px 6px rgba(0,0,0,0.75));">
        <path d="M14 2C7.373 2 2 7.373 2 14C2 23 14 34 14 34C14 34 26 23 26 14C26 7.373 20.627 2 14 2Z" fill="#10B981" stroke="#FFFFFF" stroke-width="2.2"/>
        <circle cx="14" cy="14" r="4.5" fill="#042F2E"/>
      </svg>
    `,
  });
}

export function CircularWatchMap({
  center,
  headingDeg,
  zoom,
  theme,
  route,
  traveledSegmentIndex,
  followUser,
  onUserDrag,
  onZoomChange,
  onMapTap,
}: CircularWatchMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const userMarkerRef = useRef<L.Marker | null>(null);
  const destMarkerRef = useRef<L.Marker | null>(null);
  const activeLineRef = useRef<L.Polyline | null>(null);
  const glowLineRef = useRef<L.Polyline | null>(null);
  const traveledLineRef = useRef<L.Polyline | null>(null);
  const usingFallbackRef = useRef(false);
  const [tilesLoaded, setTilesLoaded] = useState(false);

  const onUserDragRef = useRef(onUserDrag);
  const onZoomChangeRef = useRef(onZoomChange);
  const onMapTapRef = useRef(onMapTap);
  onUserDragRef.current = onUserDrag;
  onZoomChangeRef.current = onZoomChange;
  onMapTapRef.current = onMapTap;

  // Initialize Leaflet map once with automatic tile fallback & ResizeObserver
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [center.lat, center.lng],
      zoom,
      minZoom: 11,
      maxZoom: 19,
      zoomControl: false,
      attributionControl: false,
      scrollWheelZoom: false,
      doubleClickZoom: true,
      tapHold: false,
    });

    const attachTileLayer = (useFallback: boolean) => {
      if (tileLayerRef.current) {
        map.removeLayer(tileLayerRef.current);
      }
      const layer = useFallback
        ? L.tileLayer(FALLBACK_TILE_URL, {
            maxZoom: 19,
          })
        : L.tileLayer(PRIMARY_TILE_URL, {
            maxZoom: 19,
            subdomains: 'abcd',
          });

      let errorCount = 0;
      layer.on('tileload', () => {
        setTilesLoaded(true);
      });
      layer.on('tileerror', () => {
        errorCount += 1;
        if (!usingFallbackRef.current && errorCount >= 2) {
          usingFallbackRef.current = true;
          attachTileLayer(true);
        }
      });

      layer.addTo(map);
      tileLayerRef.current = layer;
    };

    attachTileLayer(false);

    const userMarker = L.marker([center.lat, center.lng], {
      icon: createUserHeadingIcon(headingDeg),
      zIndexOffset: 1000,
      interactive: false,
    }).addTo(map);

    map.on('dragstart', () => {
      onUserDragRef.current();
    });

    map.on('zoomend', () => {
      onZoomChangeRef.current(map.getZoom());
    });

    map.on('click', (e: L.LeafletMouseEvent) => {
      onMapTapRef.current({ lat: e.latlng.lat, lng: e.latlng.lng });
    });

    mapRef.current = map;
    userMarkerRef.current = userMarker;

    // Keep Leaflet viewport synced whenever circular watch size changes (desktop/mobile/fullscreen)
    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
    });
    resizeObserver.observe(el);

    const initResizeTimer = window.setTimeout(() => {
      map.invalidateSize({ animate: false });
    }, 180);

    return () => {
      window.clearTimeout(initResizeTimer);
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      userMarkerRef.current = null;
      destMarkerRef.current = null;
      activeLineRef.current = null;
      glowLineRef.current = null;
      traveledLineRef.current = null;
    };
  }, []);

  // Update zoom smoothly when driven by crown or buttons
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (Math.round(map.getZoom()) !== Math.round(zoom)) {
      map.setZoom(zoom, { animate: true });
    }
  }, [zoom]);

  // Update user marker position & heading, and pan if following
  useEffect(() => {
    const map = mapRef.current;
    const marker = userMarkerRef.current;
    if (!map || !marker) return;

    marker.setLatLng([center.lat, center.lng]);
    marker.setIcon(createUserHeadingIcon(headingDeg));

    if (followUser) {
      map.panTo([center.lat, center.lng], {
        animate: true,
        duration: 0.4,
        easeLinearity: 0.5,
      });
    }
  }, [center.lat, center.lng, headingDeg, followUser]);

  // Render route polyline + traveled segment + destination marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const cleanupRouteLayers = () => {
      if (glowLineRef.current) {
        map.removeLayer(glowLineRef.current);
        glowLineRef.current = null;
      }
      if (activeLineRef.current) {
        map.removeLayer(activeLineRef.current);
        activeLineRef.current = null;
      }
      if (traveledLineRef.current) {
        map.removeLayer(traveledLineRef.current);
        traveledLineRef.current = null;
      }
      if (destMarkerRef.current) {
        map.removeLayer(destMarkerRef.current);
        destMarkerRef.current = null;
      }
    };

    cleanupRouteLayers();

    if (!route || route.polyline.length < 2) return;

    const splitIdx = Math.min(
      Math.max(0, traveledSegmentIndex),
      route.polyline.length - 1,
    );

    const traveledCoords = route.polyline
      .slice(0, splitIdx + 1)
      .map((p): [number, number] => [p.lat, p.lng]);

    const remainingCoords = route.polyline
      .slice(splitIdx)
      .map((p): [number, number] => [p.lat, p.lng]);

    if (traveledCoords.length >= 2) {
      traveledLineRef.current = L.polyline(traveledCoords, {
        color: '#64748B',
        weight: 5,
        opacity: 0.6,
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(map);
    }

    if (remainingCoords.length >= 2) {
      glowLineRef.current = L.polyline(remainingCoords, {
        color: '#38BDF8',
        weight: 12,
        opacity: 0.34,
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(map);

      activeLineRef.current = L.polyline(remainingCoords, {
        color: '#0EA5E9',
        weight: 6,
        opacity: 0.98,
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(map);
    }

    destMarkerRef.current = L.marker(
      [route.destination.lat, route.destination.lng],
      {
        icon: createDestinationIcon(),
        zIndexOffset: 900,
      },
    ).addTo(map);
  }, [route, traveledSegmentIndex]);

  return (
    <div className="relative w-full h-full">
      <div
        ref={containerRef}
        className={`w-full h-full ${theme === 'oled-dark' ? 'oled-dark-tiles' : 'daylight-tiles'}`}
        aria-label="Bản đồ dẫn đường smartwatch"
      />
      {!tilesLoaded && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <span className="text-[11px] font-medium text-neutral-400 bg-black/70 px-3 py-1 rounded-full">
            Đang tải bản đồ...
          </span>
        </div>
      )}
    </div>
  );
}
