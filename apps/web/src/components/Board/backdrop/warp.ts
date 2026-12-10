/**
 * Rubber-sheet warp from real-world lon/lat to a map's hand-tuned SVG layout.
 *
 * Station positions on the boards are stylised (fish-eye centres, nudged labels), so a
 * plain projection would put rivers and coastlines in the wrong place relative to the
 * stations. Instead we use every station with a known lon/lat as an anchor: an affine
 * least-squares fit takes care of scale/rotation/offset, and a smooth correction of
 * the per-anchor residuals bends the geography locally so features keep their
 * relation to nearby stations (a thin-plate spline through the residuals).
 */

export type LonLat = readonly [lon: number, lat: number];
export interface Pt {
  x: number;
  y: number;
}

export interface Anchor {
  geo: LonLat;
  at: Pt;
}

export type Warp = (p: LonLat) => Pt;

interface Affine {
  ax: number;
  bx: number;
  cx: number;
  ay: number;
  by: number;
  cy: number;
}

type Vec3 = [number, number, number];
type Mat3 = [Vec3, Vec3, Vec3];

/** Equirectangular local plane: u grows east, v grows south. */
function toPlane(p: LonLat, cosLat: number): [number, number] {
  return [p[0] * cosLat, -p[1]];
}

function det3(m: Mat3): number {
  const [[a, b, c], [d, e, f], [g, h, i]] = m;
  return a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
}

/** Cramer's rule; adequate for the small, well-conditioned normal equations here. */
function solve3(m: Mat3, r: Vec3): Vec3 | null {
  const d = det3(m);
  if (Math.abs(d) < 1e-12) return null;
  const withCol = (col: number): Mat3 =>
    m.map((row, k) => row.map((v, j) => (j === col ? r[k] : v)) as Vec3) as Mat3;
  return [det3(withCol(0)) / d, det3(withCol(1)) / d, det3(withCol(2)) / d];
}

function fitAffine(planes: [number, number][], targets: Pt[]): Affine | null {
  const m: Mat3 = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  const rx: Vec3 = [0, 0, 0];
  const ry: Vec3 = [0, 0, 0];
  planes.forEach(([u, v], i) => {
    const t = targets[i];
    if (!t) return;
    const row = [u, v, 1] as const;
    row.forEach((rj, j) => {
      const mj = m[j as 0 | 1 | 2];
      row.forEach((rk, k) => {
        mj[k as 0 | 1 | 2] += rj * rk;
      });
      rx[j as 0 | 1 | 2] += rj * t.x;
      ry[j as 0 | 1 | 2] += rj * t.y;
    });
  });
  const fx = solve3(m, rx);
  const fy = solve3(m, ry);
  if (!fx || !fy) return null;
  return { ax: fx[0], bx: fx[1], cx: fx[2], ay: fy[0], by: fy[1], cy: fy[2] };
}

/** Solve A·x = b by Gaussian elimination with partial pivoting. */
function solveLinear(a: number[][], b: number[]): number[] | null {
  const n = b.length;
  const m = a.map((row, i) => [...row, b[i] ?? 0]);
  for (let c = 0; c < n; c++) {
    let piv = c;
    for (let r = c + 1; r < n; r++) {
      if (Math.abs(m[r]?.[c] ?? 0) > Math.abs(m[piv]?.[c] ?? 0)) piv = r;
    }
    const pr = m[piv];
    if (!pr || Math.abs(pr[c] ?? 0) < 1e-12) return null;
    [m[c], m[piv]] = [pr, m[c] as number[]];
    const row = m[c] as number[];
    for (let r = 0; r < n; r++) {
      const target = m[r] as number[];
      if (r === c) continue;
      const f = (target[c] ?? 0) / (row[c] ?? 1);
      if (f === 0) continue;
      for (let k = c; k <= n; k++) target[k] = (target[k] ?? 0) - f * (row[k] ?? 0);
    }
  }
  return m.map((row, i) => (row[n] ?? 0) / (row[i] ?? 1));
}

/** Thin-plate spline radial basis U(r) = r² log r (on squared distance). */
function tpsKernel(r2: number): number {
  return r2 < 1e-18 ? 0 : 0.5 * r2 * Math.log(r2);
}

/**
 * Build a warp from anchors: an affine fit (so far-away geography projects sanely)
 * plus a thin-plate spline through the residuals, which interpolates every anchor
 * exactly while bending smoothly in between. `smoothing` (≥ 0) relaxes exactness to
 * avoid folds when neighbouring stations were nudged in opposite directions.
 * Returns null with fewer than three anchors or a degenerate layout.
 */
export function createWarp(anchors: Anchor[], smoothing = 0): Warp | null {
  if (anchors.length < 3) return null;
  const lat0 = anchors.reduce((s, a) => s + a.geo[1], 0) / anchors.length;
  const cosLat = Math.cos((lat0 * Math.PI) / 180);
  const planes = anchors.map((a) => toPlane(a.geo, cosLat));
  const aff = fitAffine(
    planes,
    anchors.map((a) => a.at),
  );
  if (!aff) return null;
  const applyAffine = (u: number, v: number): Pt => ({
    x: aff.ax * u + aff.bx * v + aff.cx,
    y: aff.ay * u + aff.by * v + aff.cy,
  });

  // Work in affine-mapped (SVG-unit) space so the kernel scale is board-independent.
  const ctrl = planes.map(([u, v]) => applyAffine(u, v));
  const n = ctrl.length;
  const size = n + 3;
  const k: number[][] = Array.from({ length: size }, () => new Array<number>(size).fill(0));
  for (let i = 0; i < n; i++) {
    const pi = ctrl[i] as Pt;
    const ki = k[i] as number[];
    for (let j = 0; j < n; j++) {
      const pj = ctrl[j] as Pt;
      ki[j] = tpsKernel((pi.x - pj.x) ** 2 + (pi.y - pj.y) ** 2);
    }
    ki[i] = (ki[i] ?? 0) + smoothing;
    ki[n] = 1;
    ki[n + 1] = pi.x;
    ki[n + 2] = pi.y;
    (k[n] as number[])[i] = 1;
    (k[n + 1] as number[])[i] = pi.x;
    (k[n + 2] as number[])[i] = pi.y;
  }
  const rx = anchors.map((a, i) => a.at.x - (ctrl[i] as Pt).x).concat([0, 0, 0]);
  const ry = anchors.map((a, i) => a.at.y - (ctrl[i] as Pt).y).concat([0, 0, 0]);
  const wx = solveLinear(k, rx);
  const wy = solveLinear(k, ry);
  if (!wx || !wy) return null;

  return (p: LonLat): Pt => {
    const [u, v] = toPlane(p, cosLat);
    const q = applyAffine(u, v);
    let dx = (wx[n] ?? 0) + (wx[n + 1] ?? 0) * q.x + (wx[n + 2] ?? 0) * q.y;
    let dy = (wy[n] ?? 0) + (wy[n + 1] ?? 0) * q.x + (wy[n + 2] ?? 0) * q.y;
    for (let i = 0; i < n; i++) {
      const c = ctrl[i] as Pt;
      const u2 = tpsKernel((q.x - c.x) ** 2 + (q.y - c.y) ** 2);
      dx += (wx[i] ?? 0) * u2;
      dy += (wy[i] ?? 0) * u2;
    }
    return { x: q.x + dx, y: q.y + dy };
  };
}

/** Warp a polyline, subdividing long segments (in degrees) so curves bend smoothly. */
export function warpLine(warp: Warp, pts: readonly LonLat[], closed: boolean, step: number): Pt[] {
  const out: Pt[] = [];
  const n = pts.length;
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    if (!a || !b) continue;
    const k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let j = 0; j < k; j++) {
      const t = j / k;
      out.push(warp([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]));
    }
  }
  const last = pts[n - 1];
  if (!closed && last) out.push(warp(last));
  return out;
}

/** Catmull-Rom spline through the points as cubic Béziers, for organic shapes. */
export function smoothPath(pts: Pt[], closed: boolean): string {
  const first = pts[0];
  if (!first || pts.length < 2) return '';
  const r = (n: number) => Math.round(n * 10) / 10;
  const at = (i: number): Pt =>
    (closed
      ? pts[(i + pts.length) % pts.length]
      : pts[Math.max(0, Math.min(pts.length - 1, i))]) as Pt;
  let d = `M${r(first.x)} ${r(first.y)}`;
  const count = closed ? pts.length : pts.length - 1;
  for (let i = 0; i < count; i++) {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += `C${r(c1x)} ${r(c1y)} ${r(c2x)} ${r(c2y)} ${r(p2.x)} ${r(p2.y)}`;
  }
  return closed ? `${d}Z` : d;
}
