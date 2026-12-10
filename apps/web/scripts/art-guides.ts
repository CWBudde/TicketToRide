/**
 * Render a layout guide per map for image generation: the warped backdrop geography as flat
 * colours on white, in board coordinates. The painted map generated against a guide lines up
 * with the board because it covers the same square world rectangle (ART_RECT).
 *
 *   bun apps/web/scripts/art-guides.ts <outDir>     # writes <mapId>-guide.svg per map
 *   rsvg-convert -w 1024 -h 1024 <svg> -o <png>     # rasterize
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { MAPS } from '@ttr/map-data';
import { renderBackdrop } from '../src/components/Board/backdrop/MapBackdrop.js';
import { ART_RECT } from '../src/components/Board/backdrop/art.js';
import { backdropFor } from '../src/components/Board/backdrop/geography.js';

const FILL: Record<string, string> = {
  land: '#f1ead8',
  heath: '#c9a6d8',
  hills: '#b08a5a',
  forest: '#3f8f4a',
  airport: '#9aa3ad',
  water: '#3b7dd8',
};
const ORDER = ['land', 'heath', 'hills', 'forest', 'airport', 'water'];

const outDir = process.argv[2];
if (!outDir) {
  console.error('usage: bun apps/web/scripts/art-guides.ts <outDir>');
  process.exit(2);
}
mkdirSync(outDir, { recursive: true });

for (const meta of MAPS) {
  const stations = meta.map.stations;
  const backdrop = backdropFor(stations.map((s) => s.id));
  const r = backdrop && renderBackdrop(backdrop, stations);
  if (!r) {
    console.log(`skip ${meta.id}: no backdrop`);
    continue;
  }
  const { x, y, size } = ART_RECT;
  const parts: string[] = [];
  for (const kind of ORDER) {
    for (const f of r.features.filter((g) => g.kind === kind)) {
      const stroke = kind === 'land' ? ' stroke="#222" stroke-width="2"' : '';
      parts.push(`<path d="${f.d}" fill="${FILL[kind]}"${stroke}/>`);
    }
  }
  for (const f of r.features.filter((g) => g.kind === 'river' || g.kind === 'canal')) {
    const color = f.kind === 'canal' ? '#1a3f8f' : '#3b7dd8';
    parts.push(
      `<path d="${f.d}" fill="none" stroke="${color}" stroke-width="${f.width || 3}" stroke-linecap="round" stroke-linejoin="round"/>`,
    );
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${size} ${size}" width="1024" height="1024"><rect x="${x}" y="${y}" width="${size}" height="${size}" fill="#ffffff"/>${parts.join('')}</svg>\n`;
  const file = join(outDir, `${meta.id}-guide.svg`);
  writeFileSync(file, svg);
  console.log(`${meta.id}: ${r.features.length} features -> ${file}`);
}
