"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, AdminStats, getUser, TransitStop } from "@/lib/api";

export default function AdminPage() {
  const router = useRouter();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [stops, setStops] = useState<TransitStop[]>([]);
  const [form, setForm] = useState({ name: "", type: "bus_stop", lat: "9.032", lng: "38.747", area: "" });
  const [routeForm, setRouteForm] = useState({ name: "", start: "", destination: "", fare: "20", minutes: "30" });
  const [msg, setMsg] = useState("");

  useEffect(() => {
    const user = getUser();
    if (!user || user.role !== "admin") { router.push("/"); return; }
    load();
  }, [router]);

  const load = () => {
    api.adminStats().then(setStats).catch(() => {});
    api.adminStops().then((d) => setStops(d.stops)).catch(() => {});
  };

  const createStop = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.adminCreateStop({
      name: form.name, type: form.type,
      lat: parseFloat(form.lat), lng: parseFloat(form.lng), area: form.area,
    });
    setMsg("Stop created");
    load();
  };

  const createRoute = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.adminCreateRoute({
      name: routeForm.name, start: routeForm.start, destination: routeForm.destination,
      fare: parseFloat(routeForm.fare), minutes: parseInt(routeForm.minutes),
    });
    setMsg("Route created");
  };

  const verify = async (id: string, verified: boolean) => {
    await api.adminVerifyStop(id, verified);
    load();
  };

  const del = async (id: string) => {
    if (!confirm("Delete this stop?")) return;
    await api.adminDeleteStop(id);
    load();
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Admin Dashboard</h1>
      {msg && <p className="text-sm text-green-700">{msg}</p>}

      {stats && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ["Users", stats.total_users],
            ["Stops", stats.total_stops],
            ["Routes", stats.total_routes],
            ["Pending", stats.pending_reports],
          ].map(([label, val]) => (
            <div key={label as string} className="card text-center">
              <p className="text-2xl font-bold text-brand-700">{val as number}</p>
              <p className="text-sm text-slate-500">{label as string}</p>
            </div>
          ))}
        </div>
      )}

      <form onSubmit={createStop} className="card grid gap-3 sm:grid-cols-3">
        <h2 className="sm:col-span-3 font-semibold">Add stop</h2>
        <input className="input" placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
        <select className="input" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
          <option value="bus_stop">Bus</option>
          <option value="taxi_stand">Taxi</option>
        </select>
        <input className="input" placeholder="Area" value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} />
        <input className="input" placeholder="Lat" value={form.lat} onChange={(e) => setForm({ ...form, lat: e.target.value })} />
        <input className="input" placeholder="Lng" value={form.lng} onChange={(e) => setForm({ ...form, lng: e.target.value })} />
        <button type="submit" className="btn-primary">Create</button>
      </form>

      <form onSubmit={createRoute} className="card grid gap-3 sm:grid-cols-3">
        <h2 className="sm:col-span-3 font-semibold">Add route</h2>
        <input className="input" placeholder="Route name" value={routeForm.name} onChange={(e) => setRouteForm({ ...routeForm, name: e.target.value })} required />
        <input className="input" placeholder="Start" value={routeForm.start} onChange={(e) => setRouteForm({ ...routeForm, start: e.target.value })} required />
        <input className="input" placeholder="Destination" value={routeForm.destination} onChange={(e) => setRouteForm({ ...routeForm, destination: e.target.value })} required />
        <input className="input" placeholder="Fare ETB" value={routeForm.fare} onChange={(e) => setRouteForm({ ...routeForm, fare: e.target.value })} />
        <input className="input" placeholder="Minutes" value={routeForm.minutes} onChange={(e) => setRouteForm({ ...routeForm, minutes: e.target.value })} />
        <button type="submit" className="btn-primary">Create route</button>
      </form>

      <div className="card">
        <h2 className="font-semibold">All stops</h2>
        <div className="mt-3 max-h-96 overflow-y-auto space-y-2 text-sm">
          {stops.map((s) => (
            <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 border-b py-2">
              <span>{s.name} <span className="text-slate-400">({s.area})</span> {s.verified ? "✓" : "pending"}</span>
              <div className="flex gap-1">
                {!s.verified && <button onClick={() => verify(s.id, true)} className="btn-secondary text-xs py-1">Verify</button>}
                <button onClick={() => del(s.id)} className="btn-secondary text-xs py-1 text-red-600">Delete</button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
