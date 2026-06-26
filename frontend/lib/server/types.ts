export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string;
  password_hash: string;
  role: string;
  contribution_score: number;
  preferred_transport: string;
  home_lat?: number;
  home_lng?: number;
  work_lat?: number;
  work_lng?: number;
  created_at: string;
}

export interface TransitStop {
  id: string;
  name: string;
  type: "bus_stop" | "taxi_stand";
  latitude: number;
  longitude: number;
  area: string;
  verified: boolean;
  votes: number;
  availability_status: string;
  created_by?: string;
}

export interface Route {
  id: string;
  route_name: string;
  start_point: string;
  destination_point: string;
  fare: number;
  city: string;
  estimated_time: number;
  status: string;
  traffic_level?: string;
}

export interface Trip {
  id: string;
  user_id: string;
  origin: string;
  destination: string;
  route_id?: string;
  duration: number;
  fare: number;
  timestamp: string;
}

export interface CrowdsourceReport {
  id: string;
  stop_id: string;
  status: string;
  net_votes: number;
  created_by: string;
  created_at: string;
}

export interface StopVote {
  stop_id: string;
  user_id: string;
  vote: number;
}

export interface SubmissionLog {
  user_id: string;
  submitted_at: string;
}

export interface Db {
  users: User[];
  stops: TransitStop[];
  routes: Route[];
  route_stops: { route_id: string; stop_id: string }[];
  trips: Trip[];
  reports: CrowdsourceReport[];
  votes: StopVote[];
  submissions: SubmissionLog[];
}
