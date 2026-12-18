import type { ManeuverIconType } from '../types/navigation';

interface ManeuverGlyphProps {
  type: ManeuverIconType;
  exitNumber?: number;
  className?: string;
}

/**
 * High-contrast, thick-stroke SVG maneuver arrows engineered for instant
 * glanceability on a 1.43" 466x466 circular AMOLED smartwatch screen.
 */
export function ManeuverGlyph({
  type,
  exitNumber,
  className = 'w-10 h-10',
}: ManeuverGlyphProps) {
  switch (type) {
    case 'left':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path
            d="M32 42V22C32 18.686 29.314 16 26 16H12"
            stroke="currentColor"
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M19 8L10 16L19 24"
            stroke="currentColor"
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'right':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path
            d="M16 42V22C16 18.686 18.686 16 22 16H36"
            stroke="currentColor"
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M29 8L38 16L29 24"
            stroke="currentColor"
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'slight-left':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path
            d="M30 42V26L15 11"
            stroke="currentColor"
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M14 22V10H26"
            stroke="currentColor"
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'slight-right':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path
            d="M18 42V26L33 11"
            stroke="currentColor"
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M34 22V10H22"
            stroke="currentColor"
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'sharp-left':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path
            d="M33 42V13L13 33"
            stroke="currentColor"
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M12 22V34H24"
            stroke="currentColor"
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'sharp-right':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path
            d="M15 42V13L35 33"
            stroke="currentColor"
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M36 22V34H24"
            stroke="currentColor"
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'uturn':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path
            d="M34 42V20C34 14.477 29.523 10 24 10C18.477 10 14 14.477 14 20V35"
            stroke="currentColor"
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M7 28L14 36L21 28"
            stroke="currentColor"
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'roundabout':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <circle
            cx="24"
            cy="24"
            r="10"
            stroke="currentColor"
            strokeWidth="4.5"
            strokeOpacity="0.9"
          />
          <path
            d="M24 43V34"
            stroke="currentColor"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
          <path
            d="M24 14V6"
            stroke="currentColor"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
          <path
            d="M19 10L24 5L29 10"
            stroke="currentColor"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {exitNumber !== undefined && (
            <text
              x="24"
              y="28"
              textAnchor="middle"
              fill="currentColor"
              fontSize="12"
              fontWeight="700"
              fontFamily="Outfit, sans-serif"
            >
              {exitNumber}
            </text>
          )}
        </svg>
      );

    case 'merge':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path
            d="M15 41L24 27V9"
            stroke="currentColor"
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M33 41L24 27"
            stroke="currentColor"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeOpacity="0.55"
          />
          <path
            d="M16 16L24 8L32 16"
            stroke="currentColor"
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'arrive':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path
            d="M24 42C24 42 37 29.8 37 19.5C37 12.044 31.18 6 24 6C16.82 6 11 12.044 11 19.5C11 29.8 24 42 24 42Z"
            stroke="currentColor"
            strokeWidth="4.8"
            strokeLinejoin="round"
          />
          <circle cx="24" cy="19.5" r="4.5" fill="currentColor" />
        </svg>
      );

    case 'depart':
    case 'straight':
    default:
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path
            d="M24 42V10"
            stroke="currentColor"
            strokeWidth="5.5"
            strokeLinecap="round"
          />
          <path
            d="M14 19L24 9L34 19"
            stroke="currentColor"
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
}
