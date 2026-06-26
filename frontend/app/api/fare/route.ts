import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/server/store";

export async function GET(req: NextRequest) {
  const routeId = req.nextUrl.searchParams.get("route_id");
  const transportType = req.nextUrl.searchParams.get("transport_type") || "bus";
  if (!routeId) return NextResponse.json({ error: "route_id required" }, { status: 400 });

  const route = getDb().routes.find((r) => r.id === routeId);
  if (!route) return NextResponse.json({ error: "Fare data currently unavailable for this region." }, { status: 404 });

  const fare = transportType === "taxi" ? route.fare * 3 : route.fare;
  return NextResponse.json({ fare, currency: "ETB", transport_type: transportType });
}
