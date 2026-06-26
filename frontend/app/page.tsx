"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, Prediction } from "@/lib/api";

const TransitMap = dynamic(() => import("@/components/TransitMap"), { ssr: false });

const ADDIS_CENTER: [number, number] = [9.032, 38.747];

export default function HomePage() {
  const [pos, setPos] = useState(ADDIS_CENTER);
  const [prediction, setPrediction] = useState<Prediction | null>(null);
  const [explanation, setExplanation] = useState("");
  const [stops, setStops] = useState<{ id: string; name: string; lat: number; lng: number; type: string }[]>([]);

  useEffect(() => {
    navigator.geolocation?.getCurrentPosition(
      (p) => setPos([p.coords.latitude, p.coords.longitude]),
      () => setPos(ADDIS_CENTER)
    );
  }, []);

  useEffect(() => {
    api.nearbyStops(pos[0], pos[1]).then((d) => {
      setStops(d.stops.slice(0, 8).map((s) => ({
        id: s.id, name: s.name, lat: s.latitude, lng: s.longitude, type: s.type,
      })));
    }).catch(() => {});
    api.predictions(pos[0], pos[1], true).then((d) => {
      setPrediction(d.prediction);
      setExplanation(d.explanation || "");
    }).catch(() => {});
  }, [pos]);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-gradient-to-br from-brand-700 to-brand-900 p-6 text-white sm:p-8">
        <h1 className="text-2xl font-bold sm:text-3xl">AI Smart Transport</h1>
        <p className="mt-2 max-w-xl text-brand-100">
          Find buses, taxi stands, and plan routes across Addis Ababa with AI-powered predictions.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link href="/nearby" className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white ring-1 ring-white/30">Nearby Stops</Link>
          <Link href="/routes" className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white ring-1 ring-white/30">Plan Route</Link>
          <Link href="/chat" className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white ring-1 ring-white/30">Ask AI</Link>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <TransitMap center={pos} markers={stops.map((s) => ({ ...s, extra: s.type.replace("_", " ") }))} height="420px" />
        </div>
        <div className="space-y-4">
          {prediction && (
            <div className="card">
              <h2 className="font-semibold text-slate-800">AI Travel Insight</h2>
              <div className="mt-3 space-y-2 text-sm">
                <p>🚌 Bus ETA: <strong>{prediction.bus_eta}</strong></p>
                <p>🚕 Taxi: <strong>{prediction.taxi_availability}</strong> (~{prediction.taxi_wait_minutes} min)</p>
                <p>🚦 Congestion: <span className={`badge-${prediction.congestion.toLowerCase()}`}>{prediction.congestion}</span></p>
              </div>
              {explanation && <p className="mt-3 text-sm text-slate-600 border-t pt-3">{explanation}</p>}
            </div>
          )}
          <div className="card">
            <h2 className="font-semibold">Quick Links</h2>
            <ul className="mt-2 space-y-2 text-sm text-brand-700">
              <li><Link href="/nearby?type=bus_stop">🚌 Bus stops near you</Link></li>
              <li><Link href="/nearby?type=taxi_stand">🚕 Taxi stands near you</Link></li>
              <li><Link href="/crowdsource">➕ Add a missing stop</Link></li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
