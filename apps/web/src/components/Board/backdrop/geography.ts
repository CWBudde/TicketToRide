import type { LonLat } from './warp.js';

/**
 * Hand-traced, simplified geography for the board backdrops, in real lon/lat.
 * Accuracy target is "recognisable at a glance", not cartographic: a few dozen
 * vertices per feature, smoothed with splines at render time.
 */

export type FeatureKind =
  | 'land' // a region's landmass (e.g. the state), drawn as a soft lighter ground
  | 'water' // seas and lakes
  | 'river'
  | 'canal'
  | 'forest'
  | 'hills'
  | 'heath'
  | 'airport';

export interface GeoFeature {
  kind: FeatureKind;
  points: LonLat[];
  closed: boolean;
  /** Stroke width in SVG units for linear features. */
  width?: number;
}

export interface GeoLabel {
  text: string;
  at: LonLat;
  kind: 'water' | 'region';
  /** Rotation in degrees, for labels along rivers or canals. */
  rotate?: number;
}

export interface Backdrop {
  id: string;
  /** Real-world lon/lat for station ids; these anchor the warp onto each board layout. */
  anchors: Record<string, LonLat>;
  /** Thin-plate spline smoothing (see createWarp); 0 interpolates anchors exactly. */
  smoothing: number;
  /** Subdivision step in degrees before warping. */
  step: number;
  features: GeoFeature[];
  labels: GeoLabel[];
}

// --- Hannover (city) — shared by the Stadtbahn and the "Greater Hannover" boards ---

const hannover: Backdrop = {
  id: 'hannover',
  smoothing: 0,
  step: 0.002,
  anchors: {
    hbf: [9.741, 52.3766],
    kroepcke: [9.7386, 52.3745],
    steintor: [9.7322, 52.3752],
    aegi: [9.7446, 52.37],
    koenigsworth: [9.72, 52.38],
    waterloo: [9.729, 52.3665],
    vahrenwalder: [9.742, 52.39],
    lister: [9.755, 52.385],
    haltenhoff: [9.712, 52.392],
    bothfeld: [9.79, 52.418],
    langenhagen: [9.738, 52.44],
    nordhafen: [9.7, 52.408],
    altwarmbuechen: [9.855, 52.418],
    fasanenkrug: [9.81, 52.43],
    stoecken: [9.668, 52.41],
    garbsen: [9.598, 52.415],
    ahlem: [9.675, 52.373],
    linden: [9.718, 52.366],
    empelde: [9.66, 52.34],
    wettbergen: [9.693, 52.338],
    allerweg: [9.727, 52.357],
    sarstedt: [9.858, 52.239],
    rethen: [9.815, 52.286],
    zoo: [9.772, 52.378],
    roderbruch: [9.824, 52.387],
    anderten: [9.85, 52.364],
    misburg: [9.86, 52.39],
    alte_heide: [9.768, 52.406],
    messe_ost: [9.81, 52.32],
    // med_hochschule is deliberately not anchored: the boards place it west of the Zoo
    // while the real MHH lies east of it, and anchoring it would fold the Eilenriede.
  },
  features: [
    // Eilenriede — the large city forest east of the centre.
    {
      kind: 'forest',
      closed: true,
      points: [
        [9.757, 52.379],
        [9.762, 52.392],
        [9.776, 52.401],
        [9.795, 52.398],
        [9.803, 52.386],
        [9.797, 52.37],
        [9.784, 52.364],
        [9.769, 52.368],
      ],
    },
    // Herrenhausen Gardens / Georgengarten.
    {
      kind: 'forest',
      closed: true,
      points: [
        [9.698, 52.384],
        [9.705, 52.394],
        [9.716, 52.392],
        [9.714, 52.382],
      ],
    },
    // Hannover-Langenhagen airport (runway block north of Langenhagen).
    {
      kind: 'airport',
      closed: true,
      points: [
        [9.655, 52.458],
        [9.72, 52.466],
        [9.722, 52.46],
        [9.657, 52.452],
      ],
    },
    // Leine: from Sarstedt north through Laatzen, past the Maschsee, around the old
    // town and Herrenhausen, then north-west towards Garbsen and Neustadt.
    {
      kind: 'river',
      closed: false,
      width: 7,
      points: [
        [9.85, 52.2],
        [9.852, 52.24],
        [9.83, 52.27],
        [9.8, 52.305],
        [9.765, 52.335],
        [9.737, 52.352],
        [9.726, 52.364],
        [9.724, 52.376],
        [9.712, 52.39],
        [9.69, 52.402],
        [9.66, 52.418],
        [9.62, 52.432],
        [9.575, 52.452],
        [9.52, 52.48],
      ],
    },
    // Ihme, joining the Leine in Linden.
    {
      kind: 'river',
      closed: false,
      width: 4,
      points: [
        [9.64, 52.315],
        [9.675, 52.33],
        [9.705, 52.348],
        [9.716, 52.36],
        [9.722, 52.372],
      ],
    },
    // Mittellandkanal: west to east across the north, Nordhafen, then curving south
    // past Misburg to the Anderten lock and on towards Sehnde.
    {
      kind: 'canal',
      closed: false,
      width: 6,
      points: [
        [9.48, 52.405],
        [9.56, 52.41],
        [9.64, 52.414],
        [9.7, 52.41],
        [9.745, 52.418],
        [9.785, 52.414],
        [9.825, 52.405],
        [9.848, 52.393],
        [9.862, 52.378],
        [9.862, 52.366],
      ],
    },
    // Maschsee.
    {
      kind: 'water',
      closed: true,
      points: [
        [9.7405, 52.366],
        [9.7445, 52.3645],
        [9.745, 52.357],
        [9.7435, 52.351],
        [9.7405, 52.3515],
        [9.7395, 52.358],
      ],
    },
  ],
  labels: [
    { text: 'Eilenriede', at: [9.781, 52.385], kind: 'region' },
    { text: 'Maschsee', at: [9.752, 52.355], kind: 'water', rotate: -80 },
    { text: 'Mittellandkanal', at: [9.62, 52.42], kind: 'water', rotate: -3 },
    { text: 'Leine', at: [9.792, 52.31], kind: 'water', rotate: -45 },
    { text: 'Flughafen', at: [9.69, 52.468], kind: 'region' },
  ],
};

// --- Niedersachsen (state) ---

const niedersachsen: Backdrop = {
  id: 'niedersachsen',
  smoothing: 0,
  step: 0.04,
  anchors: {
    emden: [7.206, 53.367],
    wilhelmshaven: [8.11, 53.53],
    cuxhaven: [8.69, 53.87],
    bremerhaven: [8.58, 53.54],
    leer: [7.45, 53.23],
    oldenburg: [8.21, 53.14],
    bremen: [8.8, 53.08],
    delmenhorst: [8.63, 53.05],
    nordhorn: [7.07, 52.43],
    lingen: [7.32, 52.52],
    meppen: [7.29, 52.69],
    osnabrueck: [8.05, 52.28],
    stade: [9.48, 53.6],
    verden: [9.23, 52.92],
    nienburg: [9.21, 52.64],
    lueneburg: [10.41, 53.25],
    uelzen: [10.56, 52.97],
    celle: [10.08, 52.62],
    gifhorn: [10.55, 52.48],
    hannover: [9.73, 52.37],
    hildesheim: [9.95, 52.15],
    peine: [10.23, 52.32],
    wolfsburg: [10.79, 52.42],
    braunschweig: [10.52, 52.27],
    wolfenbuettel: [10.53, 52.16],
    salzgitter: [10.33, 52.15],
    goslar: [10.43, 51.91],
    hameln: [9.36, 52.1],
    northeim: [10.0, 51.71],
    goettingen: [9.93, 51.53],
  },
  features: [
    // State outline (simplified; the coast side is overdrawn by the sea).
    {
      kind: 'land',
      closed: true,
      points: [
        [7.2, 53.25],
        [7.05, 52.85],
        [6.75, 52.65],
        [6.7, 52.45],
        [7.0, 52.4],
        [7.05, 52.24],
        [7.3, 52.22],
        [7.55, 52.33],
        [7.75, 52.27],
        [7.9, 52.08],
        [8.2, 52.08],
        [8.4, 52.15],
        [8.45, 52.45],
        [8.7, 52.52],
        [9.0, 52.48],
        [9.05, 52.25],
        [9.1, 52.05],
        [9.35, 51.88],
        [9.45, 51.68],
        [9.6, 51.52],
        [9.65, 51.4],
        [10.0, 51.42],
        [10.2, 51.42],
        [10.55, 51.55],
        [10.65, 51.7],
        [10.6, 51.9],
        [10.9, 52.05],
        [11.05, 52.25],
        [10.95, 52.45],
        [11.0, 52.62],
        [10.8, 52.85],
        [11.15, 52.9],
        [11.6, 53.03],
        [11.25, 53.14],
        [10.6, 53.37],
        [10.1, 53.42],
        [9.75, 53.55],
        [9.2, 53.88],
        [8.6, 53.95],
        [7.0, 53.75],
      ],
    },
    // North Sea with the Dollart, Jadebusen and the Weser and Elbe mouths.
    {
      kind: 'water',
      closed: true,
      points: [
        [6.2, 53.3],
        [7.0, 53.3],
        [7.2, 53.25],
        [7.27, 53.33],
        [7.02, 53.45],
        [7.05, 53.62],
        [7.5, 53.68],
        [8.0, 53.7],
        [8.06, 53.58],
        [8.13, 53.5],
        [8.2, 53.4],
        [8.33, 53.45],
        [8.3, 53.62],
        [8.45, 53.7],
        [8.5, 53.6],
        [8.57, 53.53],
        [8.55, 53.7],
        [8.66, 53.88],
        [8.85, 53.85],
        [9.15, 53.85],
        [9.25, 54.4],
        [6.2, 54.4],
      ],
    },
    // Lüneburger Heide.
    {
      kind: 'heath',
      closed: true,
      points: [
        [9.6, 53.15],
        [10.05, 53.2],
        [10.35, 53.05],
        [10.25, 52.85],
        [9.85, 52.8],
        [9.55, 52.95],
      ],
    },
    // Harz.
    {
      kind: 'hills',
      closed: true,
      points: [
        [10.25, 51.85],
        [10.6, 51.9],
        [10.95, 51.84],
        [11.0, 51.7],
        [10.7, 51.6],
        [10.35, 51.66],
      ],
    },
    // Solling / Weserbergland.
    {
      kind: 'hills',
      closed: true,
      points: [
        [9.4, 51.9],
        [9.62, 51.88],
        [9.7, 51.72],
        [9.5, 51.66],
        [9.38, 51.75],
      ],
    },
    // Elbe — estuary to the Wendland.
    {
      kind: 'river',
      closed: false,
      width: 9,
      points: [
        [8.8, 53.86],
        [9.1, 53.83],
        [9.4, 53.7],
        [9.6, 53.58],
        [9.95, 53.54],
        [10.3, 53.43],
        [10.6, 53.37],
        [11.0, 53.25],
        [11.35, 53.12],
        [11.6, 53.03],
        [12.0, 52.95],
      ],
    },
    // Weser — Bremerhaven, Bremen, Nienburg, Minden, Hameln, Hann. Münden.
    {
      kind: 'river',
      closed: false,
      width: 6,
      points: [
        [8.56, 53.56],
        [8.55, 53.35],
        [8.65, 53.2],
        [8.8, 53.08],
        [9.0, 52.98],
        [9.15, 52.85],
        [9.21, 52.66],
        [9.05, 52.45],
        [8.92, 52.29],
        [9.1, 52.15],
        [9.36, 52.1],
        [9.45, 51.85],
        [9.65, 51.42],
      ],
    },
    // Ems — Rheine, Lingen, Meppen, Papenburg, Leer, Dollart.
    {
      kind: 'river',
      closed: false,
      width: 5,
      points: [
        [7.6, 52.0],
        [7.44, 52.28],
        [7.32, 52.52],
        [7.29, 52.69],
        [7.3, 52.85],
        [7.4, 53.07],
        [7.42, 53.2],
        [7.25, 53.3],
      ],
    },
    // Aller — Wolfsburg, Gifhorn, Celle, Verden (into the Weser).
    {
      kind: 'river',
      closed: false,
      width: 4,
      points: [
        [11.0, 52.3],
        [10.78, 52.42],
        [10.55, 52.47],
        [10.4, 52.5],
        [10.08, 52.62],
        [9.8, 52.66],
        [9.5, 52.75],
        [9.2, 52.93],
        [9.1, 52.97],
      ],
    },
    // Leine — Göttingen, Northeim, Hannover, into the Aller.
    {
      kind: 'river',
      closed: false,
      width: 4,
      points: [
        [10.05, 51.4],
        [9.93, 51.53],
        [10.0, 51.75],
        [9.85, 52.05],
        [9.86, 52.24],
        [9.73, 52.37],
        [9.6, 52.44],
        [9.5, 52.55],
        [9.58, 52.7],
      ],
    },
    // Mittellandkanal — west to east through Hannover and Wolfsburg.
    {
      kind: 'canal',
      closed: false,
      width: 3,
      points: [
        [7.6, 52.3],
        [8.3, 52.32],
        [8.92, 52.3],
        [9.3, 52.4],
        [9.73, 52.41],
        [10.2, 52.35],
        [10.55, 52.38],
        [10.8, 52.43],
        [11.1, 52.38],
      ],
    },
    // Steinhuder Meer.
    {
      kind: 'water',
      closed: true,
      points: [
        [9.28, 52.47],
        [9.33, 52.49],
        [9.38, 52.47],
        [9.33, 52.445],
      ],
    },
    // Dümmer.
    {
      kind: 'water',
      closed: true,
      points: [
        [8.3, 52.51],
        [8.34, 52.53],
        [8.36, 52.5],
        [8.32, 52.49],
      ],
    },
  ],
  labels: [
    { text: 'Nordsee', at: [7.6, 53.86], kind: 'water' },
    { text: 'Harz', at: [10.65, 51.75], kind: 'region' },
    { text: 'Lüneburger Heide', at: [9.95, 53.0], kind: 'region' },
    { text: 'Elbe', at: [10.85, 53.36], kind: 'water', rotate: 25 },
    { text: 'Weser', at: [8.98, 52.7], kind: 'water', rotate: 70 },
    { text: 'Ems', at: [7.1, 52.95], kind: 'water', rotate: 80 },
  ],
};

export const BACKDROPS: Backdrop[] = [hannover, niedersachsen];

/**
 * Pick the backdrop whose anchors cover the map's stations best (at least 80%), or
 * null. Matching on station ids lets one geography serve several boards that reuse
 * the same stations with different layouts (e.g. both Hannover maps).
 */
export function backdropFor(stationIds: string[]): Backdrop | null {
  if (stationIds.length === 0) return null;
  let best: { b: Backdrop; cover: number } | null = null;
  for (const b of BACKDROPS) {
    const cover = stationIds.filter((id) => id in b.anchors).length / stationIds.length;
    if (!best || cover > best.cover) best = { b, cover };
  }
  return best && best.cover >= 0.8 ? best.b : null;
}
