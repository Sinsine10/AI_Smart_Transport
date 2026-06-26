import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/server/store";
import { haversine } from "@/lib/server/geo";

export async function GET(req: NextRequest) {
  const lat = parseFloat(req.nextUrl.searchParams.get("lat") || "9.032");
  const lng = parseFloat(req.nextUrl.searchParams.get("lng") || "38.747");
  const type = req.nextUrl.searchParams.get("type") || "";

  const db = getDb();
  let stops = db.stops
    .filter((s) => s.verified)
    .map((s) => {
      const dist = haversine(lat, lng, s.latitude, s.longitude);
      const routeNames = db.route_stops
        .filter((rs) => rs.stop_id === s.id)
        .map((rs) => db.routes.find((r) => r.id === rs.route_id)?.route_name)
        .filter(Boolean) as string[];
      return {
        ...s,
        distance_meters: dist,
        walking_minutes: Math.max(1, Math.round(dist / 80)),
        routes: routeNames,
      };
    })
    .sort((a, b) => a.distance_meters - b.distance_meters)
    .slice(0, 50);

  if (type && type !== "all") stops = stops.filter((s) => s.type === type);

  const hasData = stops.some((s) => s.distance_meters <= 10000);
  const resp: Record<string, unknown> = { stops, count: stops.length };
  if (!hasData) {
    resp.empty_region_message =
      "This area hasn't been mapped yet. Help your community by adding the first transit stop.";
  }
  return NextResponse.json(resp);
}
