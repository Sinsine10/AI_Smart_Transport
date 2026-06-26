import { NextResponse } from "next/server";
import { getDb } from "@/lib/server/store";

export async function GET() {
  const db = getDb();
  const reports = db.reports
    .filter((r) => r.status === "pending")
    .map((r) => {
      const stop = db.stops.find((s) => s.id === r.stop_id);
      return {
        ...r,
        stop_name: stop?.name,
        stop_type: stop?.type,
      };
    });
  return NextResponse.json({ reports });
}
