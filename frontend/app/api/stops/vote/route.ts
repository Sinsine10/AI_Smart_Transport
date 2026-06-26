import { NextRequest, NextResponse } from "next/server";
import { getAuth } from "@/lib/server/auth";
import { getDb, save } from "@/lib/server/store";

export async function POST(req: NextRequest) {
  const auth = getAuth(req);
  if (!auth) return NextResponse.json({ error: "authentication required" }, { status: 401 });

  const { stop_id, vote } = await req.json();
  if (!stop_id || (vote !== 1 && vote !== -1)) {
    return NextResponse.json({ error: "Invalid vote" }, { status: 400 });
  }

  const db = getDb();
  const existing = db.votes.findIndex((v) => v.stop_id === stop_id && v.user_id === auth.user_id);
  if (existing >= 0) db.votes[existing].vote = vote;
  else db.votes.push({ stop_id, user_id: auth.user_id, vote });

  const netVotes = db.votes.filter((v) => v.stop_id === stop_id).reduce((s, v) => s + v.vote, 0);
  const stop = db.stops.find((s) => s.id === stop_id);
  if (stop) {
    stop.votes = netVotes;
    stop.verified = netVotes >= 5;
  }
  const report = db.reports.find((r) => r.stop_id === stop_id);
  if (report) {
    report.net_votes = netVotes;
    report.status = netVotes >= 5 ? "verified" : netVotes <= -3 ? "rejected" : "pending";
  }
  save();
  return NextResponse.json({ message: "vote recorded" });
}
