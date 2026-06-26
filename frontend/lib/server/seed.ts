import { Db, Route, TransitStop, User } from "./types";

export function createSeedDb(): Db {
  const stops: TransitStop[] = [
    { id: "s1", name: "Bole Medhanialem", type: "bus_stop", latitude: 8.9896, longitude: 38.7869, area: "Bole", verified: true, votes: 12, availability_status: "Unknown" },
    { id: "s2", name: "Mexico Square", type: "bus_stop", latitude: 9.0105, longitude: 38.7540, area: "Mexico", verified: true, votes: 8, availability_status: "Unknown" },
    { id: "s3", name: "Megenagna", type: "bus_stop", latitude: 9.0125, longitude: 38.8134, area: "Megenagna", verified: true, votes: 15, availability_status: "Unknown" },
    { id: "s4", name: "Piazza", type: "bus_stop", latitude: 9.0334, longitude: 38.7614, area: "Piazza", verified: true, votes: 20, availability_status: "Unknown" },
    { id: "s5", name: "Merkato", type: "bus_stop", latitude: 9.0302, longitude: 38.7370, area: "Merkato", verified: true, votes: 18, availability_status: "Unknown" },
    { id: "s6", name: "Arat Kilo", type: "bus_stop", latitude: 9.0321, longitude: 38.7635, area: "Arat Kilo", verified: true, votes: 10, availability_status: "Unknown" },
    { id: "s7", name: "CMC", type: "bus_stop", latitude: 9.0250, longitude: 38.8050, area: "CMC", verified: true, votes: 7, availability_status: "Unknown" },
    { id: "s8", name: "Kality", type: "bus_stop", latitude: 8.9350, longitude: 38.8450, area: "Kality", verified: true, votes: 5, availability_status: "Unknown" },
    { id: "s9", name: "Sarbet", type: "bus_stop", latitude: 9.0050, longitude: 38.7350, area: "Sarbet", verified: true, votes: 6, availability_status: "Unknown" },
    { id: "s10", name: "4 Kilo", type: "bus_stop", latitude: 9.0380, longitude: 38.7580, area: "4 Kilo", verified: true, votes: 9, availability_status: "Unknown" },
    { id: "t1", name: "Bole Taxi Stand", type: "taxi_stand", latitude: 8.9900, longitude: 38.7880, area: "Bole", verified: true, votes: 14, availability_status: "Available" },
    { id: "t2", name: "Piazza Taxi Stand", type: "taxi_stand", latitude: 9.0340, longitude: 38.7620, area: "Piazza", verified: true, votes: 11, availability_status: "Busy" },
    { id: "t3", name: "Merkato Taxi Stand", type: "taxi_stand", latitude: 9.0310, longitude: 38.7380, area: "Merkato", verified: true, votes: 9, availability_status: "Available" },
    { id: "t4", name: "Megenagna Taxi Stand", type: "taxi_stand", latitude: 9.0130, longitude: 38.8140, area: "Megenagna", verified: true, votes: 8, availability_status: "Available" },
    { id: "t5", name: "Mexico Taxi Stand", type: "taxi_stand", latitude: 9.0110, longitude: 38.7550, area: "Mexico", verified: true, votes: 6, availability_status: "Unknown" },
  ];

  const routes: Route[] = [
    { id: "r1", route_name: "Bole - Piazza Express", start_point: "Bole", destination_point: "Piazza", fare: 25, city: "Addis Ababa", estimated_time: 35, status: "Active", traffic_level: "Medium" },
    { id: "r2", route_name: "Megenagna - Merkato", start_point: "Megenagna", destination_point: "Merkato", fare: 20, city: "Addis Ababa", estimated_time: 45, status: "Active", traffic_level: "High" },
    { id: "r3", route_name: "Mexico - Kality", start_point: "Mexico", destination_point: "Kality", fare: 30, city: "Addis Ababa", estimated_time: 50, status: "Active", traffic_level: "Low" },
    { id: "r4", route_name: "Piazza - CMC", start_point: "Piazza", destination_point: "CMC", fare: 18, city: "Addis Ababa", estimated_time: 30, status: "Active", traffic_level: "Medium" },
    { id: "r5", route_name: "Bole - Megenagna", start_point: "Bole", destination_point: "Megenagna", fare: 12, city: "Addis Ababa", estimated_time: 20, status: "Active", traffic_level: "Low" },
    { id: "r6", route_name: "Merkato - Sarbet", start_point: "Merkato", destination_point: "Sarbet", fare: 15, city: "Addis Ababa", estimated_time: 25, status: "Active", traffic_level: "Medium" },
    { id: "r7", route_name: "4 Kilo - Bole", start_point: "4 Kilo", destination_point: "Bole", fare: 22, city: "Addis Ababa", estimated_time: 40, status: "Active", traffic_level: "Medium" },
    { id: "r8", route_name: "Arat Kilo - Mexico", start_point: "Arat Kilo", destination_point: "Mexico", fare: 16, city: "Addis Ababa", estimated_time: 28, status: "Active", traffic_level: "Low" },
  ];

  return {
    users: [] as User[],
    stops,
    routes,
    route_stops: [{ route_id: "r1", stop_id: "s1" }, { route_id: "r1", stop_id: "s4" }],
    trips: [],
    reports: [],
    votes: [],
    submissions: [],
  };
}
