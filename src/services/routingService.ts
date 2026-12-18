import type {
  LatLng,
  ManeuverIconType,
  NavigationRoute,
  PlaceResult,
  RouteStep,
  TransportMode,
} from '../types/navigation';

/** Calculate great-circle distance in meters between two LatLng coordinates. */
export function haversineDistance(a: LatLng, b: LatLng): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

/** Calculate forward compass bearing in degrees [0, 360) from a to b. */
export function calculateBearing(a: LatLng, b: LatLng): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const toDeg = (rad: number) => (rad * 180) / Math.PI;
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const dLng = toRad(b.lng - a.lng);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

/** Format meters into compact Vietnamese/international distance text. */
export function formatDistance(meters: number, lang: 'vi-VN' | 'en-US' = 'vi-VN'): string {
  if (!Number.isFinite(meters) || meters < 0) return '0 m';
  if (meters < 1000) {
    const rounded = meters < 50 ? Math.max(5, Math.round(meters / 5) * 5) : Math.round(meters / 10) * 10;
    return `${rounded} m`;
  }
  const km = meters / 1000;
  const formatted = km >= 10 ? km.toFixed(0) : km.toFixed(1);
  return lang === 'vi-VN' ? `${formatted.replace('.', ',')} km` : `${formatted} km`;
}

/** Format duration in seconds into concise watch-friendly text. */
export function formatDuration(seconds: number, lang: 'vi-VN' | 'en-US' = 'vi-VN'): string {
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return lang === 'vi-VN' ? '1 phút' : '1 min';
  }
  const totalMinutes = Math.max(1, Math.round(seconds / 60));
  if (totalMinutes < 60) {
    return lang === 'vi-VN' ? `${totalMinutes} phút` : `${totalMinutes} min`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (lang === 'vi-VN') {
    return mins > 0 ? `${hours}g ${mins}p` : `${hours} giờ`;
  }
  return mins > 0 ? `${hours}h ${mins}m` : `${hours} hr`;
}

/** Format ETA clock time (e.g., 14:28). */
export function formatEtaTime(remainingSeconds: number): string {
  const eta = new Date(Date.now() + Math.max(0, remainingSeconds) * 1000);
  return eta.toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function mapManeuverIcon(type: string, modifier?: string): ManeuverIconType {
  if (type === 'depart') return 'depart';
  if (type === 'arrive') return 'arrive';
  if (type === 'roundabout' || type === 'rotary' || type === 'roundabout turn') {
    return 'roundabout';
  }
  if (type === 'merge') return 'merge';

  switch (modifier) {
    case 'left':
      return 'left';
    case 'right':
      return 'right';
    case 'slight left':
      return 'slight-left';
    case 'slight right':
      return 'slight-right';
    case 'sharp left':
      return 'sharp-left';
    case 'sharp right':
      return 'sharp-right';
    case 'uturn':
      return 'uturn';
    default:
      return 'straight';
  }
}

export function buildVietnameseInstruction(
  type: string,
  modifier: string | undefined,
  streetName: string,
  exitNumber?: number,
  lang: 'vi-VN' | 'en-US' = 'vi-VN',
): { short: string; voice: string } {
  const road = streetName && streetName.trim().length > 0 ? streetName.trim() : '';

  if (lang === 'en-US') {
    const onto = road ? ` onto ${road}` : '';
    if (type === 'depart') {
      return {
        short: road ? `Head on ${road}` : 'Start route',
        voice: road ? `Start heading along ${road}` : 'Start your route',
      };
    }
    if (type === 'arrive') {
      return {
        short: 'Arrive at destination',
        voice: 'You have arrived at your destination',
      };
    }
    if (type === 'roundabout' || type === 'rotary') {
      const exitStr = exitNumber ? `exit ${exitNumber}` : 'the next exit';
      return {
        short: `Roundabout · ${exitStr}`,
        voice: `At the roundabout, take ${exitStr}${onto}`,
      };
    }
    const modMap: Record<string, string> = {
      left: 'Turn left',
      right: 'Turn right',
      'slight left': 'Keep left',
      'slight right': 'Keep right',
      'sharp left': 'Sharp left',
      'sharp right': 'Sharp right',
      uturn: 'Make a U-turn',
      straight: 'Continue straight',
    };
    const action = (modifier && modMap[modifier]) || 'Continue straight';
    return {
      short: road ? `${action} · ${road}` : action,
      voice: `${action}${onto}`,
    };
  }

  // Vietnamese natural voice & compact watch HUD copy
  const vaoDuong = road ? ` vào ${road}` : '';
  const theoDuong = road ? ` theo ${road}` : '';

  if (type === 'depart') {
    return {
      short: road ? `Xuất phát · ${road}` : 'Bắt đầu hành trình',
      voice: road ? `Bắt đầu di chuyển theo ${road}` : 'Bắt đầu hành trình dẫn đường',
    };
  }

  if (type === 'arrive') {
    const side =
      modifier === 'left'
        ? ' ở bên trái'
        : modifier === 'right'
          ? ' ở bên phải'
          : '';
    return {
      short: 'Đến điểm đến',
      voice: `Bạn đã đến điểm đến${side}`,
    };
  }

  if (type === 'roundabout' || type === 'rotary' || type === 'roundabout turn') {
    const exit = exitNumber ? `lối ra thứ ${exitNumber}` : 'lối ra tiếp theo';
    return {
      short: `Vòng xuyến · Lối ra ${exitNumber ?? 1}`,
      voice: `Tại vòng xuyến, đi theo ${exit}${vaoDuong}`,
    };
  }

  if (type === 'merge') {
    return {
      short: road ? `Nhập làn · ${road}` : 'Nhập làn',
      voice: `Nhập làn${vaoDuong}`,
    };
  }

  if (type === 'fork') {
    if (modifier?.includes('left')) {
      return {
        short: road ? `Đi nhánh trái · ${road}` : 'Đi nhánh bên trái',
        voice: `Tại ngã ba, giữ làn bên trái${vaoDuong}`,
      };
    }
    if (modifier?.includes('right')) {
      return {
        short: road ? `Đi nhánh phải · ${road}` : 'Đi nhánh bên phải',
        voice: `Tại ngã ba, giữ làn bên phải${vaoDuong}`,
      };
    }
  }

  switch (modifier) {
    case 'left':
      return {
        short: road ? `Rẽ trái · ${road}` : 'Rẽ trái',
        voice: `Rẽ trái${vaoDuong}`,
      };
    case 'right':
      return {
        short: road ? `Rẽ phải · ${road}` : 'Rẽ phải',
        voice: `Rẽ phải${vaoDuong}`,
      };
    case 'slight left':
      return {
        short: road ? `Chếch trái · ${road}` : 'Đi chếch trái',
        voice: `Đi chếch sang trái${vaoDuong}`,
      };
    case 'slight right':
      return {
        short: road ? `Chếch phải · ${road}` : 'Đi chếch phải',
        voice: `Đi chếch sang phải${vaoDuong}`,
      };
    case 'sharp left':
      return {
        short: road ? `Rẽ ngoặt trái · ${road}` : 'Rẽ ngoặt trái',
        voice: `Rẽ ngoặt sang trái${vaoDuong}`,
      };
    case 'sharp right':
      return {
        short: road ? `Rẽ ngoặt phải · ${road}` : 'Rẽ ngoặt phải',
        voice: `Rẽ ngoặt sang phải${vaoDuong}`,
      };
    case 'uturn':
      return {
        short: road ? `Quay đầu · ${road}` : 'Quay đầu xe',
        voice: `Quay đầu lại${theoDuong}`,
      };
    default:
      return {
        short: road ? `Đi thẳng · ${road}` : 'Tiếp tục đi thẳng',
        voice: `Tiếp tục đi thẳng${theoDuong}`,
      };
  }
}

/** Search real-world places using OpenStreetMap Nominatim API. */
export async function searchPlaces(
  query: string,
  near?: LatLng,
): Promise<PlaceResult[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const params = new URLSearchParams({
    format: 'jsonv2',
    q: trimmed,
    limit: '6',
    addressdetails: '1',
    'accept-language': 'vi,en',
  });

  if (near) {
    // Bias search around the user's current area (~30km viewbox) without restricting globally
    const delta = 0.25;
    params.set(
      'viewbox',
      `${near.lng - delta},${near.lat + delta},${near.lng + delta},${near.lat - delta}`,
    );
  }

  const response = await fetch(
    `https://nominatim.openstreetmap.org/search?${params.toString()}`,
    {
      headers: {
        Accept: 'application/json',
      },
    },
  );

  if (!response.ok) {
    throw new Error(`Không thể tìm kiếm địa điểm (mã ${response.status})`);
  }

  const data: Array<{
    place_id: number;
    lat: string;
    lon: string;
    name?: string;
    display_name: string;
    type?: string;
  }> = await response.json();

  return data.map((item) => {
    const parts = item.display_name.split(',').map((s) => s.trim());
    const primaryName = item.name && item.name.trim() ? item.name.trim() : parts[0] || trimmed;
    const secondary = parts.slice(1, 4).join(', ');
    return {
      id: String(item.place_id),
      name: primaryName,
      displayName: secondary || item.display_name,
      location: {
        lat: parseFloat(item.lat),
        lng: parseFloat(item.lon),
      },
      category: item.type,
    };
  });
}

/** Reverse geocode coordinates into a readable street/place label. */
export async function reverseGeocode(location: LatLng): Promise<string> {
  try {
    const params = new URLSearchParams({
      format: 'jsonv2',
      lat: String(location.lat),
      lon: String(location.lng),
      zoom: '17',
      'accept-language': 'vi,en',
    });
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?${params.toString()}`,
    );
    if (!res.ok) {
      return `${location.lat.toFixed(4)}, ${location.lng.toFixed(4)}`;
    }
    const data = await res.json();
    const addr = data?.address;
    if (addr) {
      const road = addr.road || addr.pedestrian || addr.suburb || data.name;
      const district = addr.city_district || addr.suburb || addr.city || addr.town;
      if (road && district && road !== district) return `${road}, ${district}`;
      if (road) return road;
    }
    if (data?.display_name) {
      return String(data.display_name).split(',').slice(0, 2).join(', ');
    }
  } catch {
    // Fall back to formatted coordinates
  }
  return `${location.lat.toFixed(4)}, ${location.lng.toFixed(4)}`;
}

/** Find index of closest vertex in a polyline to a target coordinate. */
function findClosestPolylineIndex(polyline: LatLng[], target: LatLng, startFrom = 0): number {
  let bestIdx = startFrom;
  let bestDist = Infinity;
  for (let i = startFrom; i < polyline.length; i++) {
    const d = haversineDistance(polyline[i], target);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }
  return bestIdx;
}

/** Compute real street-following route with turn-by-turn maneuvers via OSRM. */
export async function computeRoute(
  origin: LatLng,
  destination: LatLng,
  mode: TransportMode,
  originName: string,
  destinationName: string,
  lang: 'vi-VN' | 'en-US' = 'vi-VN',
): Promise<NavigationRoute> {
  const osrmProfile =
    mode === 'walking' ? 'foot' : mode === 'cycling' ? 'bike' : 'driving';

  const url = `https://router.project-osrm.org/route/v1/${osrmProfile}/${origin.lng},${origin.lat};${destination.lng},${destination.lat}?overview=full&geometries=geojson&steps=true`;

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Không thể tính lộ trình (mã ${response.status}). Vui lòng thử lại.`);
  }

  const data = await response.json();
  if (data.code !== 'Ok' || !Array.isArray(data.routes) || data.routes.length === 0) {
    throw new Error('Không tìm thấy tuyến đường phù hợp giữa hai điểm này.');
  }

  const primary = data.routes[0];
  const coords: [number, number][] = primary.geometry?.coordinates ?? [];
  const polyline: LatLng[] = coords.map(([lng, lat]) => ({ lat, lng }));

  // Adjust duration slightly for realistic urban speeds on foot/bike if public OSRM car server responds uniformly
  const leg = primary.legs?.[0];
  const rawSteps: Array<{
    name: string;
    distance: number;
    duration: number;
    maneuver: {
      type: string;
      modifier?: string;
      location: [number, number];
      exit?: number;
    };
  }> = leg?.steps ?? [];

  let lastPolyIdx = 0;
  const steps: RouteStep[] = rawSteps.map((s, idx) => {
    const loc: LatLng = {
      lat: s.maneuver.location[1],
      lng: s.maneuver.location[0],
    };
    const polyIdx = findClosestPolylineIndex(polyline, loc, lastPolyIdx);
    lastPolyIdx = polyIdx;

    const { short, voice } = buildVietnameseInstruction(
      s.maneuver.type,
      s.maneuver.modifier,
      s.name || '',
      s.maneuver.exit,
      lang,
    );

    return {
      id: `step-${idx}`,
      index: idx,
      instruction: short,
      voiceInstruction: voice,
      streetName: s.name || (idx === rawSteps.length - 1 ? destinationName : 'Đường không tên'),
      distanceMeters: s.distance,
      durationSeconds: s.duration,
      maneuverType: s.maneuver.type,
      maneuverModifier: s.maneuver.modifier,
      icon: mapManeuverIcon(s.maneuver.type, s.maneuver.modifier),
      location: loc,
      exitNumber: s.maneuver.exit,
      polylineIndex: polyIdx,
    };
  });

  // Ensure realistic duration estimates for walking (~5 km/h) and cycling (~15 km/h) if OSRM returns driving-like durations
  const totalDistanceMeters: number = primary.distance ?? 0;
  let totalDurationSeconds: number = primary.duration ?? 0;
  if (mode === 'walking' && totalDistanceMeters > 0) {
    const expectedWalkSec = totalDistanceMeters / 1.38; // ~5 km/h
    if (totalDurationSeconds < expectedWalkSec * 0.55) {
      totalDurationSeconds = expectedWalkSec;
    }
  } else if (mode === 'cycling' && totalDistanceMeters > 0) {
    const expectedBikeSec = totalDistanceMeters / 4.2; // ~15 km/h
    if (totalDurationSeconds < expectedBikeSec * 0.55) {
      totalDurationSeconds = expectedBikeSec;
    }
  }

  return {
    id: `route-${Date.now()}`,
    originName,
    destinationName,
    origin,
    destination,
    mode,
    totalDistanceMeters,
    totalDurationSeconds,
    polyline: polyline.length >= 2 ? polyline : [origin, destination],
    steps,
    createdAt: Date.now(),
  };
}

/** Interpolate exact LatLng and heading along a route polyline given traveled meters. */
export function sampleRouteAtDistance(
  polyline: LatLng[],
  traveledMeters: number,
): {
  position: LatLng;
  bearing: number;
  segmentIndex: number;
  completed: boolean;
} {
  if (polyline.length === 0) {
    return { position: { lat: 10.7769, lng: 106.7009 }, bearing: 0, segmentIndex: 0, completed: true };
  }
  if (polyline.length === 1 || traveledMeters <= 0) {
    const bearing = polyline.length > 1 ? calculateBearing(polyline[0], polyline[1]) : 0;
    return { position: polyline[0], bearing, segmentIndex: 0, completed: false };
  }

  let acc = 0;
  for (let i = 0; i < polyline.length - 1; i++) {
    const a = polyline[i];
    const b = polyline[i + 1];
    const segLen = haversineDistance(a, b);
    if (acc + segLen >= traveledMeters && segLen > 0) {
      const ratio = (traveledMeters - acc) / segLen;
      return {
        position: {
          lat: a.lat + (b.lat - a.lat) * ratio,
          lng: a.lng + (b.lng - a.lng) * ratio,
        },
        bearing: calculateBearing(a, b),
        segmentIndex: i,
        completed: false,
      };
    }
    acc += segLen;
  }

  const last = polyline[polyline.length - 1];
  const prev = polyline[polyline.length - 2];
  return {
    position: last,
    bearing: calculateBearing(prev, last),
    segmentIndex: polyline.length - 1,
    completed: true,
  };
}

/** Precompute cumulative distance in meters at each vertex of a polyline. */
export function computeCumulativeDistances(polyline: LatLng[]): number[] {
  const result: number[] = [0];
  let total = 0;
  for (let i = 1; i < polyline.length; i++) {
    total += haversineDistance(polyline[i - 1], polyline[i]);
    result.push(total);
  }
  return result;
}
