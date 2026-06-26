import { NextRequest, NextResponse } from "next/server";
import { getAuth } from "@/lib/server/auth";
import { geminiChat, predict } from "@/lib/server/predictions";

export async function POST(req: NextRequest) {
  const auth = getAuth(req);
  if (!auth) return NextResponse.json({ error: "authentication required" }, { status: 401 });

  const { message, lat = 9.032, lng = 38.747 } = await req.json();
  if (!message) return NextResponse.json({ error: "message required" }, { status: 400 });

  const prediction = predict(lat, lng);
  const reply = await geminiChat(message, prediction);
  return NextResponse.json({ reply });
}
