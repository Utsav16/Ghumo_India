export interface LatLon {
  lat: number;
  lon: number;
}

/** Straight-line distance in km. */
export function km(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const r = Math.PI / 180;
  const dLat = (lat2 - lat1) * r;
  const dLon = (lon2 - lon1) * r;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(dLon / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(a));
}

export function kmBetween(a: LatLon, b: LatLon): number {
  return km(a.lat, a.lon, b.lat, b.lon);
}

/** "300 m", "4.4 km", "27 km". */
export function fmtKm(d: number): string {
  if (d < 1) return Math.max(100, Math.round(d * 10) * 100) + ' m';
  return (d < 10 ? d.toFixed(1) : String(Math.round(d))) + ' km';
}

/** "7.4 km from Madikeri". */
export function fromHub(d: number, hub: string): string {
  return fmtKm(d) + ' from ' + hub;
}

/** Is this the destination's reference place itself (Hawa Mahal for Jaipur), or right on top of it? */
export function atHub(p: { name: string; km: number }, hub: string): boolean {
  return p.name.trim().toLowerCase() === hub.trim().toLowerCase() || p.km < 0.05;
}

/** "Fort · 11 km from Hawa Mahal", without the distance on the reference place itself. */
export function placeDetail(p: { name: string; sub: string; km: number }, hub: string): string {
  return atHub(p, hub) ? p.sub : p.sub + ' · ' + fromHub(p.km, hub);
}

/** The closest items to a point, nearest first. */
export function nearest<T extends LatLon>(
  items: readonly T[],
  from: LatLon,
  opts: { maxKm?: number; limit?: number; skip?: (item: T) => boolean } = {},
): Array<{ item: T; dist: number }> {
  const out: Array<{ item: T; dist: number }> = [];
  for (const item of items) {
    if (opts.skip && opts.skip(item)) continue;
    const dist = kmBetween(from, item);
    if (opts.maxKm === undefined || dist <= opts.maxKm) out.push({ item, dist });
  }
  out.sort((a, b) => a.dist - b.dist);
  return opts.limit === undefined ? out : out.slice(0, opts.limit);
}
