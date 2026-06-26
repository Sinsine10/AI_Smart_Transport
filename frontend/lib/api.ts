// Use built-in Next.js API routes by default (works with npm run dev, no Go backend needed).
// Set NEXT_PUBLIC_API_URL only if using the separate Go backend on Render.
const API_URL = process.env.NEXT_PUBLIC_API_URL || "";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("token");
}

export function setToken(token: string) {
  localStorage.setItem("token", token);
}

export function clearToken() {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
}

export function getUser() {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem("user");
  return raw ? JSON.parse(raw) : null;
}

export function setUser(user: unknown) {
  localStorage.setItem("user", JSON.stringify(user));
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_URL}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  health: () => request<{ status: string }>("/api/health"),

  register: (body: { name: string; email: string; phone?: string; password: string }) =>
    request<{ user: unknown; token: string }>("/api/auth/register", { method: "POST", body: JSON.stringify(body) }),

  login: (body: { email: string; password: string }) =>
    request<{ user: unknown; token: string }>("/api/auth/login", { method: "POST", body: JSON.stringify(body) }),

  nearbyStops: (lat: number, lng: number, type?: string) =>
    request<{ stops: TransitStop[]; empty_region_message?: string; count: number }>(
      `/api/stops/nearby?lat=${lat}&lng=${lng}${type ? `&type=${type}` : ""}`
    ),

  listRoutes: () => request<{ routes: Route[] }>("/api/routes"),

  planRoute: (source: string, destination: string, transport_type = "bus") =>
    request<{ plans: RoutePlan[] }>("/api/routes/plan", {
      method: "POST",
      body: JSON.stringify({ source, destination, transport_type }),
    }),

  getFare: (routeId: string, transport_type = "bus") =>
    request<{ fare: number; currency: string }>(`/api/fare?route_id=${routeId}&transport_type=${transport_type}`),

  predictions: (lat: number, lng: number, explain = true) =>
    request<{ prediction: Prediction; explanation?: string }>(
      `/api/predictions?lat=${lat}&lng=${lng}&explain=${explain}`
    ),

  chat: (message: string, lat?: number, lng?: number) =>
    request<{ reply: string }>("/api/chat", {
      method: "POST",
      body: JSON.stringify({ message, lat, lng }),
    }),

  submitStop: (body: { name: string; type: string; lat: number; lng: number; area?: string }) =>
    request<{ stop: TransitStop; message: string }>("/api/stops/report", { method: "POST", body: JSON.stringify(body) }),

  voteStop: (stop_id: string, vote: number) =>
    request<{ message: string }>("/api/stops/vote", { method: "POST", body: JSON.stringify({ stop_id, vote }) }),

  pendingReports: () => request<{ reports: CrowdsourceReport[] }>("/api/crowdsource/pending"),

  profile: () => request<{ user: User; trips: Trip[] }>("/api/profile"),

  updateProfile: (body: Partial<User>) =>
    request<{ message: string }>("/api/profile", { method: "PUT", body: JSON.stringify(body) }),

  searchPlaces: (q: string) => request<{ places: Place[] }>(`/api/places/search?q=${encodeURIComponent(q)}`),

  adminStats: () => request<AdminStats>("/api/admin/stats"),
  adminStops: () => request<{ stops: TransitStop[] }>("/api/admin/stops"),
  adminCreateStop: (body: { name: string; type: string; lat: number; lng: number; area?: string }) =>
    request<{ message: string }>("/api/admin/stops", { method: "POST", body: JSON.stringify(body) }),
  adminDeleteStop: (id: string) => request<{ message: string }>(`/api/admin/stops/${id}`, { method: "DELETE" }),
  adminVerifyStop: (id: string, verified: boolean) =>
    request<{ message: string }>(`/api/admin/stops/${id}/verify`, { method: "PATCH", body: JSON.stringify({ verified }) }),
  adminCreateRoute: (body: { name: string; start: string; destination: string; fare: number; minutes: number }) =>
    request<{ message: string }>("/api/admin/routes", { method: "POST", body: JSON.stringify(body) }),
  adminDeleteRoute: (id: string) => request<{ message: string }>(`/api/admin/routes/${id}`, { method: "DELETE" }),
};

export interface TransitStop {
  id: string;
  name: string;
  type: string;
  latitude: number;
  longitude: number;
  area: string;
  verified: boolean;
  votes: number;
  availability_status: string;
  distance_meters?: number;
  walking_minutes?: number;
  routes?: string[];
}

export interface Route {
  id: string;
  route_name: string;
  start_point: string;
  destination_point: string;
  fare: number;
  estimated_time: number;
}

export interface RoutePlan {
  id: string;
  summary: string;
  total_minutes: number;
  total_fare: number;
  congestion: string;
  walking_minutes: number;
  transit_minutes: number;
  is_recommended: boolean;
  steps: { mode: string; instruction: string; duration_minutes: number; distance_meters: number }[];
}

export interface Prediction {
  bus_eta: string;
  taxi_availability: string;
  taxi_wait_minutes: number;
  congestion: string;
  confidence: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  preferred_transport?: string;
}

export interface Trip {
  id: string;
  origin: string;
  destination: string;
  route_name?: string;
  duration: number;
  fare: number;
  timestamp: string;
}

export interface CrowdsourceReport {
  id: string;
  stop_id: string;
  status: string;
  net_votes: number;
  stop_name?: string;
  stop_type?: string;
}

export interface Place {
  name: string;
  lat: number;
  lng: number;
}

export interface AdminStats {
  total_users: number;
  total_stops: number;
  total_routes: number;
  pending_reports: number;
}
