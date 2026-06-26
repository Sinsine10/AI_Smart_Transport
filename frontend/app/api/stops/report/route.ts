import { NextRequest, NextResponse } from "next/server";
import { getAuth } from "@/lib/server/auth";
import { getDb, save } from "@/lib/server/store";
import { randomUUID } from "crypto";

export async function POST(req: NextRequest) {
  const auth = getAuth(req);
  if (!auth) return NextResponse.json({ error: "authentication required" }, { status: 401 });

  const { name, type, lat, lng, area } = await req.json();
  if (!name || !type || lat == null || lng == null) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  const db = getDb();
  const dayAgo = Date.now() - 24 * 60 * 60 * 1000;
  const recent = db.submissions.filter(
    (s) => s.user_id === auth.user_id && new Date(s.submitted_at).getTime() > dayAgo
  );
  if (recent.length >= 5) {
    return NextResponse.json({ error: "rate limit exceeded: max 5 submissions per 24 hours" }, { status: 429 });
  }

  const stop = {
    id: randomUUID(),
    name,
    type,
    latitude: lat,
    longitude: lng,
    area: area || "",
    verified: false,
    votes: 0,
    availability_status: "Unknown",
    created_by: auth.user_id,
  };
  db.stops.push(stop);
  db.reports.push({
    id: randomUUID(),
    stop_id: stop.id,
    status: "pending",
    net_votes: 0,
    created_by: auth.user_id,
    created_at: new Date().toISOString(),
  });
  db.submissions.push({ user_id: auth.user_id, submitted_at: new Date().toISOString() });
  save();

  return NextResponse.json({ stop, message: "Submission pending community verification" }, { status: 201 });
}
