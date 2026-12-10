import type { Station } from '@ttr/engine';
import { memo, useMemo } from 'react';
import { ART_RECT, artFor } from './art.js';
import { type Backdrop, type FeatureKind, type GeoLabel, backdropFor } from './geography.js';
import { type Anchor, type Pt, createWarp, smoothPath, warpLine } from './warp.js';

interface RenderedFeature {
  kind: FeatureKind;
  d: string;
  width: number;
}
interface RenderedLabel extends GeoLabel {
  pos: Pt;
}
export interface RenderedBackdrop {
  id: string;
  features: RenderedFeature[];
  labels: RenderedLabel[];
}

/** Warp a backdrop onto a board layout. Pure; exported for tests. */
export function renderBackdrop(backdrop: Backdrop, stations: Station[]): RenderedBackdrop | null {
  const anchors: Anchor[] = [];
  for (const s of stations) {
    const geo = backdrop.anchors[s.id];
    if (geo) anchors.push({ geo, at: { x: s.x, y: s.y } });
  }
  const warp = createWarp(anchors, backdrop.smoothing);
  if (!warp) return null;
  return {
    id: backdrop.id,
    features: backdrop.features.map((f) => ({
      kind: f.kind,
      d: smoothPath(warpLine(warp, f.points, f.closed, backdrop.step), f.closed),
      width: f.width ?? 0,
    })),
    labels: backdrop.labels.map((l) => ({ ...l, pos: warp(l.at) })),
  };
}

const AREA_STYLE: Partial<Record<FeatureKind, { fill: string; opacity: number }>> = {
  land: { fill: '#3b4a5f', opacity: 0.45 },
  heath: { fill: '#7e5a8c', opacity: 0.16 },
  hills: { fill: 'url(#bdHills)', opacity: 0.55 },
  forest: { fill: 'url(#bdForest)', opacity: 0.6 },
  airport: { fill: '#64748b', opacity: 0.35 },
  water: { fill: '#1d4e89', opacity: 0.55 },
};

/**
 * Geographic backdrop (coast, rivers, lakes, forests, hills) beneath the routes.
 * Purely decorative: aria-hidden and transparent to pointer events so panning works.
 */
export const MapBackdrop = memo(function MapBackdrop({ stations }: { stations: Station[] }) {
  const rendered = useMemo(() => {
    const b = backdropFor(stations.map((s) => s.id));
    return b ? renderBackdrop(b, stations) : null;
  }, [stations]);
  const art = useMemo(() => artFor(stations), [stations]);
  if (!rendered) return null;

  // Painted art, if any, replaces the vector areas and lines; labels stay on top.
  // Otherwise: areas first (land under water), then linear features, then labels.
  const order: FeatureKind[] = ['land', 'heath', 'hills', 'forest', 'airport', 'water'];
  const areas = art ? [] : order.flatMap((k) => rendered.features.filter((f) => f.kind === k));
  const lines = art
    ? []
    : rendered.features.filter((f) => f.kind === 'river' || f.kind === 'canal');

  return (
    // biome-ignore lint/a11y/noAriaHiddenOnFocusable: a decorative <g> with no tabindex or handlers is never focusable
    <g aria-hidden="true" pointerEvents="none" data-backdrop={rendered.id}>
      <defs>
        <pattern id="bdForest" width="10" height="10" patternUnits="userSpaceOnUse">
          <rect width="10" height="10" fill="#14532d" />
          <circle cx="3" cy="3" r="1.6" fill="#166534" />
          <circle cx="8" cy="7.5" r="1.6" fill="#166534" />
        </pattern>
        <pattern
          id="bdHills"
          width="14"
          height="10"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(-8)"
        >
          <rect width="14" height="10" fill="#4b3f2f" />
          <path d="M0 8 L4 3 L8 8 M7 8 L11 4 L14 8" fill="none" stroke="#7c6a4f" strokeWidth={1} />
        </pattern>
        <filter id="bdSoft" x="-5%" y="-5%" width="110%" height="110%">
          <feGaussianBlur stdDeviation="1.2" />
        </filter>
      </defs>

      {art && (
        <image
          href={art}
          x={ART_RECT.x}
          y={ART_RECT.y}
          width={ART_RECT.size}
          height={ART_RECT.size}
          preserveAspectRatio="none"
        />
      )}

      {areas.map((f, i) => {
        const st = AREA_STYLE[f.kind];
        if (!st) return null;
        return (
          <path
            key={`a${i}`}
            d={f.d}
            fill={st.fill}
            fillOpacity={st.opacity}
            stroke={f.kind === 'land' ? '#64748b' : f.kind === 'water' ? '#3b82f6' : 'none'}
            strokeOpacity={f.kind === 'land' ? 0.5 : 0.35}
            strokeWidth={f.kind === 'land' ? 1.5 : 1}
            strokeDasharray={f.kind === 'land' ? '6 4' : undefined}
            filter={f.kind === 'land' ? undefined : 'url(#bdSoft)'}
          />
        );
      })}

      {lines.map((f, i) => (
        <path
          key={`l${i}`}
          d={f.d}
          fill="none"
          stroke={f.kind === 'canal' ? '#2b6cb0' : '#2563eb'}
          strokeOpacity={0.5}
          strokeWidth={f.width || 3}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={f.kind === 'canal' ? '1 0' : undefined}
        />
      ))}

      {rendered.labels.map((l) => (
        <text
          key={l.text}
          x={l.pos.x}
          y={l.pos.y}
          textAnchor="middle"
          dominantBaseline="middle"
          transform={l.rotate ? `rotate(${l.rotate} ${l.pos.x} ${l.pos.y})` : undefined}
          fontSize={l.kind === 'water' ? 11 : 12}
          fontStyle="italic"
          letterSpacing={l.kind === 'region' ? 2 : 0.5}
          fill={l.kind === 'water' ? '#93c5fd' : '#cbd5e1'}
          fillOpacity={0.45}
        >
          {l.text}
        </text>
      ))}
    </g>
  );
});
