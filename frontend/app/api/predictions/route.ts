import { NextRequest, NextResponse } from "next/server";
import { geminiExplain, predict } from "@/lib/server/predictions";

export async function GET(req: NextRequest) {
  const lat = parseFloat(req.nextUrl.searchParams.get("lat") || "9.032");
  const lng = parseFloat(req.nextUrl.searchParams.get("lng") || "38.747");
  const explain = req.nextUrl.searchParams.get("explain") === "true";

  const prediction = predict(lat, lng);
  const resp: Record<string, unknown> = { prediction };
  if (explain) resp.explanation = await geminiExplain(prediction, "Addis Ababa transit");
  return NextResponse.json(resp);
}
