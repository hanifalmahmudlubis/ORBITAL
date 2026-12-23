const MINUTE = 60;
const YEAR = 31_557_600;

export interface Stop {
  id: string;
  name: string;
  lightSeconds: number;
  sky: string;
  accent: string;
}

export const STOPS: Stop[] = [
  { id: 'bumi', name: 'Bumi', lightSeconds: 400 / 299_792.458, sky: '#0B1640', accent: '#8FD0FF' },
  { id: 'mars', name: 'Mars', lightSeconds: 12.5 * MINUTE, sky: '#34131A', accent: '#FFA873' },
  { id: 'saturnus', name: 'Saturnus', lightSeconds: 80 * MINUTE, sky: '#2A2210', accent: '#F4D88F' },
  { id: 'trappist', name: 'TRAPPIST-1e', lightSeconds: 40.7 * YEAR, sky: '#360D17', accent: '#FF9A8A' },
  { id: 'andromeda', name: 'PA-99-N2 b', lightSeconds: 2.5e6 * YEAR, sky: '#062F33', accent: '#7FE8D6' },
  { id: 'pusaran', name: 'M51-ULS-1b', lightSeconds: 28e6 * YEAR, sky: '#210F48', accent: '#C9B0FF' },
];

/** Kekuatan distorsi lensa tiap transit; 1 berarti berpindah galaksi. */
export const TRANSIT_WARP = [0.12, 0.08, 0.45, 1, 1];

export const LAST = STOPS.length - 1;
