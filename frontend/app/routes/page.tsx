"use client";

import { useState } from "react";
import { api, RoutePlan } from "@/lib/api";

export default function RoutesPage() {
  const [source, setSource] = useState("Bole");
  const [destination, setDestination] = useState("Piazza");
  const [transport, setTransport] = useState("bus");
  const [plans, setPlans] = useState<RoutePlan[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const plan = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const { plans: p } = await api.planRoute(source, destination, transport);
      setPlans(p);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to plan route");
      setPlans([]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Route Planner</h1>
        <p className="text-slate-500">Plan your journey across Addis Ababa</p>
      </div>

      <form onSubmit={plan} className="card grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className="text-sm font-medium">From</label>
          <input className="input mt-1" value={source} onChange={(e) => setSource(e.target.value)} placeholder="e.g. Bole" required />
        </div>
        <div>
          <label className="text-sm font-medium">To</label>
          <input className="input mt-1" value={destination} onChange={(e) => setDestination(e.target.value)} placeholder="e.g. Piazza" required />
        </div>
        <div>
          <label className="text-sm font-medium">Transport</label>
          <select className="input mt-1" value={transport} onChange={(e) => setTransport(e.target.value)}>
            <option value="bus">Bus</option>
            <option value="taxi">Taxi</option>
          </select>
        </div>
        <div className="flex items-end">
          <button type="submit" className="btn-primary w-full" disabled={loading}>
            {loading ? "Planning..." : "Find Routes"}
          </button>
        </div>
      </form>

      {error && <p className="text-red-600 text-sm">{error}</p>}

      <div className="space-y-4">
        {plans.map((p) => (
          <div key={p.id} className={`card ${p.is_recommended ? "ring-2 ring-brand-500" : ""}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold">{p.summary}</h3>
              <div className="flex gap-2">
                {p.is_recommended && <span className="badge bg-brand-100 text-brand-800">Recommended</span>}
                <span className={`badge-${p.congestion.toLowerCase()}`}>{p.congestion} traffic</span>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-4 text-sm text-slate-600">
              <span>⏱ {p.total_minutes} min total</span>
              <span>🚶 {p.walking_minutes} min walking</span>
              <span>💰 {p.total_fare > 0 ? `${p.total_fare} ETB` : "Free (walk)"}</span>
            </div>
            <ol className="mt-4 space-y-2 border-t pt-4 text-sm">
              {p.steps.map((step, i) => (
                <li key={i} className="flex gap-2">
                  <span className="text-slate-400">{i + 1}.</span>
                  <span>
                    <span className="font-medium capitalize">{step.mode}</span> — {step.instruction}
                    <span className="text-slate-400"> ({step.duration_minutes} min)</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>
    </div>
  );
}
