"use client";

import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { api, TransitStop } from "@/lib/api";

const TransitMap = dynamic(() => import("@/components/TransitMap"), { ssr: false });
const ADDIS: [number, number] = [9.032, 38.747];

function NearbyContent() {
  const params = useSearchParams();
  const typeFilter = params.get("type") || "";
  const [pos, setPos] = useState(ADDIS);
  const [stops, setStops] = useState<TransitStop[]>([]);
  const [emptyMsg, setEmptyMsg] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    navigator.geolocation?.getCurrentPosition(
      (p) => setPos([p.coords.latitude, p.coords.longitude]),
      () => setPos(ADDIS)
    );
  }, []);

  useEffect(() => {
    setLoading(true);
    api.nearbyStops(pos[0], pos[1], typeFilter || undefined)
      .then((d) => {
        setStops(d.stops);
        setEmptyMsg(d.empty_region_message || "");
      })
      .catch(() => setStops([]))
      .finally(() => setLoading(false));
  }, [pos, typeFilter]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Nearby Stops</h1>
        <p className="text-slate-500">Bus stops and taxi stands near your location</p>
      </div>

      {emptyMsg && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-900 text-sm">
          {emptyMsg}
        </div>
      )}

      <TransitMap
        center={pos}
        markers={stops.map((s) => ({
          id: s.id, name: s.name, lat: s.latitude, lng: s.longitude, type: s.type,
          extra: `${Math.round(s.distance_meters || 0)}m · ~${s.walking_minutes} min walk`,
        }))}
        height="350px"
      />

      {loading ? (
        <p className="text-slate-500">Loading stops...</p>
      ) : stops.length === 0 ? (
        <p className="text-slate-500">No verified stops found nearby.</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {stops.map((s) => (
            <div key={s.id} className="card">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-semibold">{s.name}</h3>
                  <p className="text-sm text-slate-500">{s.area}</p>
                </div>
                <span className={s.type === "taxi_stand" ? "badge-taxi" : "badge-bus"}>
                  {s.type === "taxi_stand" ? "Taxi" : "Bus"}
                </span>
              </div>
              <p className="mt-2 text-sm">
                {Math.round(s.distance_meters || 0)}m away · ~{s.walking_minutes} min walk
              </p>
              {s.availability_status !== "Unknown" && (
                <p className="text-sm text-slate-600">Status: {s.availability_status}</p>
              )}
              {s.routes && s.routes.length > 0 && (
                <p className="mt-1 text-xs text-slate-500">Routes: {s.routes.join(", ")}</p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function NearbyPage() {
  return (
    <Suspense fallback={<p>Loading...</p>}>
      <NearbyContent />
    </Suspense>
  );
}
