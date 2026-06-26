import { NextRequest, NextResponse } from "next/server";
import { getAuth, publicUser } from "@/lib/server/auth";
import { getDb, save } from "@/lib/server/store";

export async function GET(req: NextRequest) {
  const auth = getAuth(req);
  if (!auth) return NextResponse.json({ error: "authentication required" }, { status: 401 });

  const db = getDb();
  const user = db.users.find((u) => u.id === auth.user_id);
  if (!user) return NextResponse.json({ error: "user not found" }, { status: 404 });

  const trips = db.trips
    .filter((t) => t.user_id === auth.user_id)
    .slice(0, 20)
    .map((t) => ({
      ...t,
      route_name: db.routes.find((r) => r.id === t.route_id)?.route_name || "",
    }));

  return NextResponse.json({ user: publicUser(user), trips });
}

export async function PUT(req: NextRequest) {
  const auth = getAuth(req);
  if (!auth) return NextResponse.json({ error: "authentication required" }, { status: 401 });

  const body = await req.json();
  const db = getDb();
  const user = db.users.find((u) => u.id === auth.user_id);
  if (!user) return NextResponse.json({ error: "user not found" }, { status: 404 });

  if (body.preferred_transport) user.preferred_transport = body.preferred_transport;
  if (body.home_lat != null) user.home_lat = body.home_lat;
  if (body.home_lng != null) user.home_lng = body.home_lng;
  if (body.work_lat != null) user.work_lat = body.work_lat;
  if (body.work_lng != null) user.work_lng = body.work_lng;
  save();

  return NextResponse.json({ message: "profile updated" });
}
