import { NextRequest, NextResponse } from "next/server";
import { getAuth } from "@/lib/server/auth";
import { geocodeAddis, haversine, matchRoute } from "@/lib/server/geo";
import { getDb, save } from "@/lib/server/store";
import { randomUUID } from "crypto";

export async function POST(req: NextRequest) {
  const { source, destination, transport_type = "bus" } = await req.json();
  if (!source || !destination) {
    return NextResponse.json({ error: "source and destination required" }, { status: 400 });
  }

  const db = getDb();
  const [srcLat, srcLng] = geocodeAddis(source);
  const [dstLat, dstLng] = geocodeAddis(destination);
  const walkDist = haversine(srcLat, srcLng, dstLat, dstLng);
  const walkMinutes = Math.max(5, Math.round(walkDist / 80));

  let matched = db.routes.filter(
    (r) => r.status === "Active" && matchRoute(source, destination, r.start_point, r.destination_point)
  );
  if (matched.length === 0) matched = db.routes.filter((r) => r.status === "Active").slice(0, 3);

  const plans = matched.map((r, i) => {
    const fare = transport_type === "taxi" ? r.fare * 3 : r.fare;
    const transitMin = r.estimated_time;
    const totalMin = transitMin + Math.round(walkMinutes / 2);
    return {
      id: `route-${i}`,
      summary: r.route_name,
      total_minutes: totalMin,
      total_fare: fare,
      congestion: r.traffic_level || "Medium",
      walking_minutes: walkMinutes,
      transit_minutes: transitMin,
      is_recommended: false,
      steps: [
        { mode: "walk", instruction: `Walk to ${r.start_point} stop`, duration_minutes: Math.round(walkMinutes / 3), distance_meters: walkDist / 3 },
        { mode: "transit", instruction: `Take ${r.route_name} to ${r.destination_point}`, duration_minutes: transitMin, distance_meters: walkDist },
        { mode: "walk", instruction: `Walk to ${destination}`, duration_minutes: Math.round(walkMinutes / 3), distance_meters: walkDist / 3 },
      ],
    };
  });

  plans.push({
    id: "walk-only",
    summary: "Walking route",
    total_minutes: walkMinutes,
    total_fare: 0,
    congestion: "Low",
    walking_minutes: walkMinutes,
    transit_minutes: 0,
    is_recommended: false,
    steps: [{ mode: "walk", instruction: `Walk from ${source} to ${destination}`, duration_minutes: walkMinutes, distance_meters: walkDist }],
  });

  let bestIdx = 0;
  let bestScore = Infinity;
  plans.forEach((p, i) => {
    let score = p.total_minutes;
    if (p.congestion === "High") score += 15;
    else if (p.congestion === "Medium") score += 5;
    if (score < bestScore) { bestScore = score; bestIdx = i; }
  });
  if (plans.length > 0) plans[bestIdx].is_recommended = true;

  const auth = getAuth(req);
  if (auth && plans.length > 0) {
    const rec = plans[bestIdx];
    db.trips.unshift({
      id: randomUUID(),
      user_id: auth.user_id,
      origin: source,
      destination,
      route_id: matched[bestIdx]?.id,
      duration: rec.total_minutes,
      fare: rec.total_fare,
      timestamp: new Date().toISOString(),
    });
    save();
  }

  return NextResponse.json({ plans });
}
