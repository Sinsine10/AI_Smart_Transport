const LOCATIONS: Record<string, [number, number]> = {
  bole: [8.9896, 38.7869],
  piazza: [9.0334, 38.7614],
  merkato: [9.0302, 38.7370],
  mexico: [9.0105, 38.7540],
  megenagna: [9.0125, 38.8134],
  kality: [8.9350, 38.8450],
  cmc: [9.0250, 38.8050],
  sarbet: [9.0050, 38.7350],
  "4 kilo": [9.0380, 38.7580],
  "arat kilo": [9.0321, 38.7635],
  "addis ababa": [9.0320, 38.7469],
};

export function haversine(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 6371000;
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLng = (lng2 - lng1) * rad;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function geocodeAddis(place: string): [number, number] {
  const key = place.toLowerCase().trim();
  for (const [name, coords] of Object.entries(LOCATIONS)) {
    if (key.includes(name) || name.includes(key)) return coords;
  }
  return [9.032, 38.747];
}

export function matchRoute(start: string, dest: string, routeStart: string, routeDest: string) {
  const s = start.toLowerCase();
  const d = dest.toLowerCase();
  const rs = routeStart.toLowerCase();
  const rd = routeDest.toLowerCase();
  return (
    (s.includes(rs) || rs.includes(s)) && (d.includes(rd) || rd.includes(d)
    ) || (s.includes(rd) || rd.includes(s)) && (d.includes(rs) || rs.includes(d))
  );
}
