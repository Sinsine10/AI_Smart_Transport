import { NextRequest, NextResponse } from "next/server";
import { getAuth } from "@/lib/server/auth";
import { getDb, save } from "@/lib/server/store";
import { randomUUID } from "crypto";

function requireAdmin(req: NextRequest) {
  const auth = getAuth(req);
  if (!auth) return { error: NextResponse.json({ error: "authentication required" }, { status: 401 }) };
  if (auth.role !== "admin") return { error: NextResponse.json({ error: "admin access required" }, { status: 403 }) };
  return { auth };
}

export async function POST(req: NextRequest) {
  const check = requireAdmin(req);
  if (check.error) return check.error;

  const { name, start, destination, fare, minutes } = await req.json();
  const db = getDb();
  db.routes.push({
    id: randomUUID(),
    route_name: name,
    start_point: start,
    destination_point: destination,
    fare: fare || 0,
    city: "Addis Ababa",
    estimated_time: minutes || 30,
    status: "Active",
    traffic_level: "Medium",
  });
  save();
  return NextResponse.json({ message: "route created" }, { status: 201 });
}
