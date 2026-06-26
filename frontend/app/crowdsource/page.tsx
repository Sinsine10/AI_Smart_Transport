"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, CrowdsourceReport, getToken } from "@/lib/api";

const TransitMap = dynamic(() => import("@/components/TransitMap"), { ssr: false });

export default function CrowdsourcePage() {
  const router = useRouter();
  const [pos, setPos] = useState<[number, number]>([9.032, 38.747]);
  const [form, setForm] = useState({ name: "", type: "bus_stop", area: "" });
  const [reports, setReports] = useState<CrowdsourceReport[]>([]);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!getToken()) { router.push("/login"); return; }
    navigator.geolocation?.getCurrentPosition((p) => setPos([p.coords.latitude, p.coords.longitude]));
    api.pendingReports().then((d) => setReports(d.reports)).catch(() => {});
  }, [router]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      const res = await api.submitStop({ ...form, lat: pos[0], lng: pos[1] });
      setMsg(res.message);
      setForm({ name: "", type: "bus_stop", area: "" });
      const { reports: r } = await api.pendingReports();
      setReports(r);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submission failed");
    }
  };

  const vote = async (stopId: string, voteVal: number) => {
    try {
      await api.voteStop(stopId, voteVal);
      const { reports: r } = await api.pendingReports();
      setReports(r);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Vote failed");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Contribute a Stop</h1>
        <p className="text-slate-500">Help map Addis Ababa transit — stops need +5 votes to go live</p>
      </div>

      <TransitMap center={pos} height="280px" onMapClick={(lat, lng) => setPos([lat, lng])} />

      <form onSubmit={submit} className="card grid gap-4 sm:grid-cols-2">
        <div>
          <label className="text-sm font-medium">Stop name</label>
          <input className="input mt-1" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
        </div>
        <div>
          <label className="text-sm font-medium">Type</label>
          <select className="input mt-1" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
            <option value="bus_stop">Bus Stop</option>
            <option value="taxi_stand">Taxi Stand</option>
          </select>
        </div>
        <div>
          <label className="text-sm font-medium">Area</label>
          <input className="input mt-1" value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} placeholder="e.g. Bole" />
        </div>
        <div className="flex items-end">
          <button type="submit" className="btn-primary w-full">Submit Stop</button>
        </div>
      </form>

      {msg && <p className="text-sm text-green-700">{msg}</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}

      <div>
        <h2 className="font-semibold">Pending community reports</h2>
        <div className="mt-3 space-y-2">
          {reports.length === 0 ? (
            <p className="text-sm text-slate-500">No pending reports.</p>
          ) : reports.map((r) => (
            <div key={r.id} className="card flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-medium">{r.stop_name}</p>
                <p className="text-xs text-slate-500">{r.stop_type?.replace("_", " ")} · {r.net_votes} net votes</p>
              </div>
              <div className="flex gap-2">
                <button onClick={() => vote(r.stop_id, 1)} className="btn-secondary text-xs">👍 +1</button>
                <button onClick={() => vote(r.stop_id, -1)} className="btn-secondary text-xs">👎 -1</button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
