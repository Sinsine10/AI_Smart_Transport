-- Seed data is applied idempotently (admin is created at API startup)
-- Bus stops in Addis Ababa
INSERT INTO transit_stops (name, type, location, area, verified, votes, availability_status)
SELECT * FROM (VALUES
    ('Bole Medhanialem', 'bus_stop', ST_SetSRID(ST_MakePoint(38.7869, 8.9896), 4326), 'Bole', true, 12, 'Unknown'),
    ('Mexico Square', 'bus_stop', ST_SetSRID(ST_MakePoint(38.7540, 9.0105), 4326), 'Mexico', true, 8, 'Unknown'),
    ('Megenagna', 'bus_stop', ST_SetSRID(ST_MakePoint(38.8134, 9.0125), 4326), 'Megenagna', true, 15, 'Unknown'),
    ('Piazza', 'bus_stop', ST_SetSRID(ST_MakePoint(38.7614, 9.0334), 4326), 'Piazza', true, 20, 'Unknown'),
    ('Merkato', 'bus_stop', ST_SetSRID(ST_MakePoint(38.7370, 9.0302), 4326), 'Merkato', true, 18, 'Unknown'),
    ('Arat Kilo', 'bus_stop', ST_SetSRID(ST_MakePoint(38.7635, 9.0321), 4326), 'Arat Kilo', true, 10, 'Unknown'),
    ('CMC', 'bus_stop', ST_SetSRID(ST_MakePoint(38.8050, 9.0250), 4326), 'CMC', true, 7, 'Unknown'),
    ('Kality', 'bus_stop', ST_SetSRID(ST_MakePoint(38.8450, 8.9350), 4326), 'Kality', true, 5, 'Unknown'),
    ('Sarbet', 'bus_stop', ST_SetSRID(ST_MakePoint(38.7350, 9.0050), 4326), 'Sarbet', true, 6, 'Unknown'),
    ('4 Kilo', 'bus_stop', ST_SetSRID(ST_MakePoint(38.7580, 9.0380), 4326), '4 Kilo', true, 9, 'Unknown')
) AS v(name, type, location, area, verified, votes, availability_status)
WHERE NOT EXISTS (SELECT 1 FROM transit_stops WHERE name = v.name);

-- Taxi stands
INSERT INTO transit_stops (name, type, location, area, verified, votes, availability_status)
SELECT * FROM (VALUES
    ('Bole Taxi Stand', 'taxi_stand', ST_SetSRID(ST_MakePoint(38.7880, 8.9900), 4326), 'Bole', true, 14, 'Available'),
    ('Piazza Taxi Stand', 'taxi_stand', ST_SetSRID(ST_MakePoint(38.7620, 9.0340), 4326), 'Piazza', true, 11, 'Busy'),
    ('Merkato Taxi Stand', 'taxi_stand', ST_SetSRID(ST_MakePoint(38.7380, 9.0310), 4326), 'Merkato', true, 9, 'Available'),
    ('Megenagna Taxi Stand', 'taxi_stand', ST_SetSRID(ST_MakePoint(38.8140, 9.0130), 4326), 'Megenagna', true, 8, 'Available'),
    ('Mexico Taxi Stand', 'taxi_stand', ST_SetSRID(ST_MakePoint(38.7550, 9.0110), 4326), 'Mexico', true, 6, 'Unknown')
) AS v(name, type, location, area, verified, votes, availability_status)
WHERE NOT EXISTS (SELECT 1 FROM transit_stops WHERE name = v.name);

-- Routes
INSERT INTO routes (route_name, start_point, destination_point, fare, estimated_time, status)
SELECT * FROM (VALUES
    ('Bole - Piazza Express', 'Bole', 'Piazza', 25.00::decimal, 35, 'Active'),
    ('Megenagna - Merkato', 'Megenagna', 'Merkato', 20.00::decimal, 45, 'Active'),
    ('Mexico - Kality', 'Mexico', 'Kality', 30.00::decimal, 50, 'Active'),
    ('Piazza - CMC', 'Piazza', 'CMC', 18.00::decimal, 30, 'Active'),
    ('Bole - Megenagna', 'Bole', 'Megenagna', 12.00::decimal, 20, 'Active'),
    ('Merkato - Sarbet', 'Merkato', 'Sarbet', 15.00::decimal, 25, 'Active'),
    ('4 Kilo - Bole', '4 Kilo', 'Bole', 22.00::decimal, 40, 'Active'),
    ('Arat Kilo - Mexico', 'Arat Kilo', 'Mexico', 16.00::decimal, 28, 'Active')
) AS v(route_name, start_point, destination_point, fare, estimated_time, status)
WHERE NOT EXISTS (SELECT 1 FROM routes WHERE route_name = v.route_name);

INSERT INTO route_stops (route_id, stop_id, stop_order)
SELECT r.id, s.id, 1
FROM routes r
JOIN transit_stops s ON s.name = 'Bole Medhanialem'
WHERE r.route_name = 'Bole - Piazza Express'
  AND NOT EXISTS (SELECT 1 FROM route_stops rs WHERE rs.route_id = r.id AND rs.stop_id = s.id);

INSERT INTO route_stops (route_id, stop_id, stop_order)
SELECT r.id, s.id, 2
FROM routes r
JOIN transit_stops s ON s.name = 'Piazza'
WHERE r.route_name = 'Bole - Piazza Express'
  AND NOT EXISTS (SELECT 1 FROM route_stops rs WHERE rs.route_id = r.id AND rs.stop_id = s.id);

INSERT INTO traffic_data (route_id, traffic_level)
SELECT r.id, 'Medium'
FROM routes r WHERE r.route_name = 'Bole - Piazza Express'
  AND NOT EXISTS (SELECT 1 FROM traffic_data t WHERE t.route_id = r.id);

INSERT INTO traffic_data (route_id, traffic_level)
SELECT r.id, 'High'
FROM routes r WHERE r.route_name = 'Megenagna - Merkato'
  AND NOT EXISTS (SELECT 1 FROM traffic_data t WHERE t.route_id = r.id);

INSERT INTO traffic_data (route_id, traffic_level)
SELECT r.id, 'Low'
FROM routes r WHERE r.route_name = 'Bole - Megenagna'
  AND NOT EXISTS (SELECT 1 FROM traffic_data t WHERE t.route_id = r.id);

INSERT INTO fares (route_id, transport_type, amount)
SELECT r.id, 'bus', r.fare FROM routes r
WHERE NOT EXISTS (SELECT 1 FROM fares f WHERE f.route_id = r.id AND f.transport_type = 'bus');

INSERT INTO fares (route_id, transport_type, amount)
SELECT r.id, 'taxi', r.fare * 3 FROM routes r
WHERE NOT EXISTS (SELECT 1 FROM fares f WHERE f.route_id = r.id AND f.transport_type = 'taxi');
