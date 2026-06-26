import { NextResponse } from "next/server";
import { getDb } from "@/lib/server/store";

export async function GET() {
  const db = getDb();
  return NextResponse.json({
    routes: db.routes.filter((r) => r.status === "Active"),
  });
}
