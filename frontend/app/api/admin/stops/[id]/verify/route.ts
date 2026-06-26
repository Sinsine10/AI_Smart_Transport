import { NextRequest, NextResponse } from "next/server";
import { getAuth } from "@/lib/server/auth";
import { getDb, save } from "@/lib/server/store";

function requireAdmin(req: NextRequest) {
  const auth = getAuth(req);
  if (!auth) return { error: NextResponse.json({ error: "authentication required" }, { status: 401 }) };
  if (auth.role !== "admin") return { error: NextResponse.json({ error: "admin access required" }, { status: 403 }) };
  return { auth };
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const check = requireAdmin(req);
  if (check.error) return check.error;
  const { id } = await params;
  const { verified } = await req.json();
  const db = getDb();
  const stop = db.stops.find((s) => s.id === id);
  if (stop) stop.verified = !!verified;
  const report = db.reports.find((r) => r.stop_id === id);
  if (report) report.status = verified ? "verified" : "rejected";
  save();
  return NextResponse.json({ message: "stop updated" });
}
