export interface LatLng {
  lat: number;
  lng: number;
}

export type TransportMode = 'driving' | 'cycling' | 'walking';

export type WatchScreen =
  | 'map'
  | 'turn'
  | 'steps'
  | 'saved'
  | 'voice'
  | 'settings';

export type MapTheme = 'oled-dark' | 'daylight';

export type ManeuverIconType =
  | 'depart'
  | 'arrive'
  | 'straight'
  | 'left'
  | 'right'
  | 'slight-left'
  | 'slight-right'
  | 'sharp-left'
  | 'sharp-right'
  | 'uturn'
  | 'roundabout'
  | 'merge';

export interface RouteStep {
  id: string;
  index: number;
  instruction: string;
  voiceInstruction: string;
  streetName: string;
  distanceMeters: number;
  durationSeconds: number;
  maneuverType: string;
  maneuverModifier?: string;
  icon: ManeuverIconType;
  location: LatLng;
  exitNumber?: number;
  /** Index in the full route polyline closest to this maneuver */
  polylineIndex: number;
}

export interface NavigationRoute {
  id: string;
  originName: string;
  destinationName: string;
  origin: LatLng;
  destination: LatLng;
  mode: TransportMode;
  totalDistanceMeters: number;
  totalDurationSeconds: number;
  polyline: LatLng[];
  steps: RouteStep[];
  createdAt: number;
}

export interface PlaceResult {
  id: string;
  name: string;
  displayName: string;
  location: LatLng;
  category?: string;
}

export interface SavedPlace {
  id: string;
  label: string;
  address: string;
  location: LatLng;
  tag: 'home' | 'work' | 'favorite' | 'recent';
}

export interface VoiceSettings {
  enabled: boolean;
  language: 'vi-VN' | 'en-US';
  rate: number;
  volume: number;
  chimesEnabled: boolean;
  hapticsEnabled: boolean;
  autoAnnounceDistance: 150 | 250 | 400;
}

export interface HapticEvent {
  id: number;
  pattern: 'right' | 'left' | 'arrive' | 'start';
  label: string;
}
