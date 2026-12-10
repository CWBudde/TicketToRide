import type { Station } from '@ttr/engine';
import { MAPS } from '@ttr/map-data';
import hannoverFunUrl from '../../../assets/maps/hannover-fun.webp';
import hannoverUrl from '../../../assets/maps/hannover.webp';
import niedersachsenUrl from '../../../assets/maps/niedersachsen.webp';

/**
 * Painted map art. Each image is generated against a layout guide of the warped backdrop
 * (apps/web/scripts/art-guides.ts) and covers the square world rectangle ART_RECT, which
 * contains the whole board (-80..1080 × -80..960) with equal margin above and below.
 */
export const ART_RECT = { x: -80, y: -140, size: 1160 } as const;

/** Art per map id. It is painted for that map's station layout, so it is keyed by map. */
const ART: Record<string, string> = {
  hannover: hannoverUrl,
  'hannover-fun': hannoverFunUrl,
  niedersachsen: niedersachsenUrl,
};

/**
 * The art painted for this exact station layout, or null. Game state carries no map id, so the
 * layout is matched against the known maps by station id and position.
 */
export function artFor(stations: Station[]): string | null {
  const pos = new Map(stations.map((s) => [s.id, s]));
  const meta = MAPS.find(
    (m) =>
      m.map.stations.length === stations.length &&
      m.map.stations.every((s) => {
        const t = pos.get(s.id);
        return t !== undefined && t.x === s.x && t.y === s.y;
      }),
  );
  return (meta && ART[meta.id]) ?? null;
}
