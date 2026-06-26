import { NextRequest, NextResponse } from "next/server";
import { getAuth } from "@/lib/server/auth";
import { getDb } from "@/lib/server/store";

function requireAdmin(req: NextRequest) {
  const auth = getAuth(req);
  if (!auth) return { error: NextResponse.json({ error: "authentication required" }, { status: 401 }) };
  if (auth.role !== "admin") return { error: NextResponse.json({ error: "admin access required" }, { status: 403 }) };
  return { auth };
}

export async function GET(req: NextRequest) {
  const check = requireAdmin(req);
  if (check.error) return check.error;
  const db = getDb();
  return NextResponse.json({
    total_users: db.users.length,
    total_stops: db.stops.length,
    total_routes: db.routes.length,
    pending_reports: db.reports.filter((r) => r.status === "pending").length,
  });
}
