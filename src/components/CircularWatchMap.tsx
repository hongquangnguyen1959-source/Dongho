import { useEffect, useRef } from 'react';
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

const TILE_URLS: Record<MapTheme, string> = {
  'oled-dark': 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
  daylight: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
};

function createUserHeadingIcon(headingDeg: number): L.DivIcon {
  return L.divIcon({
    className: 'gt-user-marker',
    iconSize: [40, 40],
    iconAnchor: [20, 20],
    html: `
      <div style="width:40px;height:40px;display:flex;align-items:center;justify-content:center;position:relative;">
        <div style="position:absolute;inset:2px;border-radius:9999px;background:rgba(56,189,248,0.22);border:1.5px solid rgba(56,189,248,0.5);"></div>
        <svg width="26" height="26" viewBox="0 0 28 28" style="transform:rotate(${headingDeg}deg);transition:transform 260ms cubic-bezier(0.16,1,0.3,1);filter:drop-shadow(0 2px 5px rgba(0,0,0,0.65));">
          <path d="M14 2L24 24L14 19.2L4 24L14 2Z" fill="#38BDF8" stroke="#FFFFFF" stroke-width="2" stroke-linejoin="round"/>
        </svg>
      </div>
    `,
  });
}

function createDestinationIcon(): L.DivIcon {
  return L.divIcon({
    className: 'gt-dest-marker',
    iconSize: [28, 36],
    iconAnchor: [14, 34],
    html: `
      <svg width="28" height="36" viewBox="0 0 28 36" style="filter:drop-shadow(0 3px 6px rgba(0,0,0,0.7));">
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

  const onUserDragRef = useRef(onUserDrag);
  const onZoomChangeRef = useRef(onZoomChange);
  const onMapTapRef = useRef(onMapTap);
  onUserDragRef.current = onUserDrag;
  onZoomChangeRef.current = onZoomChange;
  onMapTapRef.current = onMapTap;

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [center.lat, center.lng],
      zoom,
      minZoom: 11,
      maxZoom: 19,
      zoomControl: false,
      attributionControl: false,
      scrollWheelZoom: false, // Handled by Huawei GT 3 Pro Digital Crown listener
      doubleClickZoom: true,
      tapHold: false,
    });

    const tile = L.tileLayer(TILE_URLS[theme], {
      maxZoom: 19,
      subdomains: 'abcd',
    }).addTo(map);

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
    tileLayerRef.current = tile;
    userMarkerRef.current = userMarker;

    // Ensure proper size calculation inside circular container
    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      window.clearTimeout(resizeTimer);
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

  // Update tile theme
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    tileLayerRef.current = L.tileLayer(TILE_URLS[theme], {
      maxZoom: 19,
      subdomains: 'abcd',
    }).addTo(map);
  }, [theme]);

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
        opacity: 0.55,
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(map);
    }

    if (remainingCoords.length >= 2) {
      glowLineRef.current = L.polyline(remainingCoords, {
        color: '#38BDF8',
        weight: 11,
        opacity: 0.28,
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(map);

      activeLineRef.current = L.polyline(remainingCoords, {
        color: '#0EA5E9',
        weight: 5.5,
        opacity: 0.96,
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
    <div
      ref={containerRef}
      className={`w-full h-full ${theme === 'oled-dark' ? 'oled-dark-tiles' : 'daylight-tiles'}`}
      aria-label="Bản đồ dẫn đường smartwatch"
    />
  );
}
