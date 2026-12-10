import { MAPS } from '@ttr/map-data';
import { describe, expect, it } from 'vitest';
import { renderBackdrop } from './MapBackdrop.js';
import { artFor } from './art.js';
import { BACKDROPS, backdropFor } from './geography.js';
import { createWarp, smoothPath } from './warp.js';

describe('createWarp', () => {
  it('reproduces an exact affine layout', () => {
    // Synthetic anchors on a pure affine map: the residual correction must be ~0.
    const geo = [
      [9.7, 52.3],
      [9.8, 52.3],
      [9.7, 52.4],
      [9.8, 52.4],
      [9.75, 52.35],
    ] as const;
    const cos = Math.cos((52.35 * Math.PI) / 180);
    const anchors = geo.map(([lon, lat]) => ({
      geo: [lon, lat] as const,
      at: { x: 1000 * lon * cos + 5, y: -1000 * lat + 900 },
    }));
    const warp = createWarp(anchors);
    expect(warp).not.toBeNull();
    const p = warp?.([9.73, 52.33]);
    expect(p?.x).toBeCloseTo(1000 * 9.73 * cos + 5, 3);
    expect(p?.y).toBeCloseTo(-1000 * 52.33 + 900, 3);
  });

  it('needs at least three anchors', () => {
    expect(createWarp([])).toBeNull();
  });
});

describe('smoothPath', () => {
  it('closes closed paths and leaves open ones open', () => {
    const pts = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
    ];
    expect(smoothPath(pts, true).endsWith('Z')).toBe(true);
    expect(smoothPath(pts, false).endsWith('Z')).toBe(false);
  });
});

describe('backdrops', () => {
  it('every shipped map gets a backdrop', () => {
    for (const m of MAPS) {
      expect(backdropFor(m.map.stations.map((s) => s.id)), m.id).not.toBeNull();
    }
  });

  it('anchors land within a few units of their stations, and paths are finite', () => {
    for (const m of MAPS) {
      const b = backdropFor(m.map.stations.map((s) => s.id));
      if (!b) throw new Error(m.id);
      const r = renderBackdrop(b, m.map.stations);
      expect(r, m.id).not.toBeNull();
      for (const f of r?.features ?? []) expect(f.d).not.toMatch(/NaN|Infinity/);
      // Rivers should hug the station layout, so the warp error at anchors stays small.
      const warp = createWarp(
        m.map.stations.flatMap((s) => {
          const geo = b.anchors[s.id];
          return geo ? [{ geo, at: { x: s.x, y: s.y } }] : [];
        }),
        b.smoothing,
      );
      for (const s of m.map.stations) {
        const geo = b.anchors[s.id];
        if (!geo || !warp) continue;
        const p = warp(geo);
        expect(Math.hypot(p.x - s.x, p.y - s.y), `${m.id}/${s.id}`).toBeLessThan(25);
      }
    }
  });

  it('backdrop ids are unique', () => {
    expect(new Set(BACKDROPS.map((b) => b.id)).size).toBe(BACKDROPS.length);
  });
});

describe('artFor', () => {
  it('finds distinct art for every map layout', () => {
    const urls = MAPS.map((m) => artFor(m.map.stations));
    for (const u of urls) expect(u).toBeTruthy();
    expect(new Set(urls).size).toBe(MAPS.length);
  });

  it('matches a copied layout but not a moved one', () => {
    const stations = MAPS[0]?.map.stations ?? [];
    const copy = structuredClone(stations).reverse();
    expect(artFor(copy)).toBe(artFor(stations));
    const moved = copy.map((s, i) => (i === 0 ? { ...s, x: s.x + 1 } : s));
    expect(artFor(moved)).toBeNull();
  });
});
