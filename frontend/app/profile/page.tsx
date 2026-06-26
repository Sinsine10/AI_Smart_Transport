"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, getToken, Trip, User } from "@/lib/api";

export default function ProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [preferred, setPreferred] = useState("bus");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    if (!getToken()) { router.push("/login"); return; }
    api.profile().then((d) => {
      setUser(d.user);
      setTrips(d.trips || []);
      setPreferred(d.user.preferred_transport || "bus");
    }).catch(() => router.push("/login"));
  }, [router]);

  const save = async () => {
    try {
      await api.updateProfile({ preferred_transport: preferred });
      setMsg("Preferences saved.");
    } catch {
      setMsg("Failed to save.");
    }
  };

  if (!user) return <p>Loading...</p>;

  return (
    <div className="space-y-6 max-w-lg">
      <h1 className="text-2xl font-bold">Profile</h1>
      <div className="card">
        <p><strong>Name:</strong> {user.name}</p>
        <p className="mt-1"><strong>Email:</strong> {user.email}</p>
        <p className="mt-1"><strong>Role:</strong> {user.role}</p>
      </div>
      <div className="card">
        <h2 className="font-semibold">Preferences</h2>
        <label className="mt-3 block text-sm">Preferred transport</label>
        <select className="input mt-1" value={preferred} onChange={(e) => setPreferred(e.target.value)}>
          <option value="bus">Bus</option>
          <option value="taxi">Taxi</option>
        </select>
        <button onClick={save} className="btn-primary mt-3">Save</button>
        {msg && <p className="mt-2 text-sm text-green-700">{msg}</p>}
      </div>
      <div className="card">
        <h2 className="font-semibold">Trip history</h2>
        {trips.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">No trips yet. Plan a route to start building history.</p>
        ) : (
          <ul className="mt-3 space-y-2 text-sm">
            {trips.map((t) => (
              <li key={t.id} className="border-b border-slate-100 pb-2">
                {t.origin} → {t.destination}
                <span className="text-slate-400"> · {t.duration} min · {t.fare} ETB</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
