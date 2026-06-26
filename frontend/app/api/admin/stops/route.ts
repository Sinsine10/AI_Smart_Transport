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

export async function GET(req: NextRequest) {
  const check = requireAdmin(req);
  if (check.error) return check.error;
  return NextResponse.json({ stops: getDb().stops });
}

export async function POST(req: NextRequest) {
  const check = requireAdmin(req);
  if (check.error) return check.error;
  const { name, type, lat, lng, area } = await req.json();
  const db = getDb();
  db.stops.push({
    id: randomUUID(), name, type, latitude: lat, longitude: lng,
    area: area || "", verified: true, votes: 0, availability_status: "Unknown",
    created_by: check.auth!.user_id,
  });
  save();
  return NextResponse.json({ message: "stop created" }, { status: 201 });
}
