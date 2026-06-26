package services

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"math"
	"net/http"
	"net/url"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/ai-smart-transport/backend/internal/models"
)

type RoutesService struct {
	db      *pgxpool.Pool
	osrmURL string
}

func NewRoutesService(db *pgxpool.Pool, osrmURL string) *RoutesService {
	return &RoutesService{db: db, osrmURL: osrmURL}
}

func (s *RoutesService) List(ctx context.Context) ([]models.Route, error) {
	rows, err := s.db.Query(ctx, `
		SELECT id, route_name, start_point, destination_point, fare, city, estimated_time, status
		FROM routes WHERE status = 'Active' ORDER BY route_name
	`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var routes []models.Route
	for rows.Next() {
		var r models.Route
		if err := rows.Scan(&r.ID, &r.RouteName, &r.StartPoint, &r.DestinationPoint, &r.Fare, &r.City, &r.EstimatedTime, &r.Status); err != nil {
			return nil, err
		}
		routes = append(routes, r)
	}
	return routes, nil
}

func (s *RoutesService) GetFare(ctx context.Context, routeID uuid.UUID, transportType string) (float64, error) {
	var amount float64
	err := s.db.QueryRow(ctx, `
		SELECT amount FROM fares WHERE route_id = $1 AND transport_type = $2
	`, routeID, transportType).Scan(&amount)
	if err != nil {
		var fallback float64
		err2 := s.db.QueryRow(ctx, `SELECT fare FROM routes WHERE id = $1`, routeID).Scan(&fallback)
		if err2 != nil {
			return 0, fmt.Errorf("fare data currently unavailable for this region")
		}
		if transportType == "taxi" {
			return fallback * 3, nil
		}
		return fallback, nil
	}
	return amount, nil
}

func (s *RoutesService) Plan(ctx context.Context, userID *uuid.UUID, source, destination, transportPref string) ([]models.RoutePlan, error) {
	srcLat, srcLng, err := s.geocodeAddis(source)
	if err != nil {
		return nil, err
	}
	dstLat, dstLng, err := s.geocodeAddis(destination)
	if err != nil {
		return nil, err
	}

	walkMeters, walkMinutes, walkSteps, err := s.getWalkingRoute(srcLng, srcLat, dstLng, dstLat)
	if err != nil {
		walkMeters = haversine(srcLat, srcLng, dstLat, dstLng)
		walkMinutes = int(walkMeters/80) + 5
		walkSteps = []models.RouteStep{{
			Mode: "walk", Instruction: fmt.Sprintf("Walk from %s to %s", source, destination),
			Duration: walkMinutes, Distance: walkMeters,
		}}
	}

	dbRoutes, _ := s.findMatchingRoutes(ctx, source, destination)
	var plans []models.RoutePlan

	for i, r := range dbRoutes {
		congestion := s.getCongestion(ctx, r.ID)
		transitMin := r.EstimatedTime
		totalMin := transitMin + walkMinutes/2
		fare, _ := s.GetFare(ctx, r.ID, transportPref)
		if fare == 0 {
			fare = r.Fare
		}
		if transportPref == "taxi" && fare == r.Fare {
			fare = r.Fare * 3
		}

		steps := []models.RouteStep{
			{Mode: "walk", Instruction: fmt.Sprintf("Walk to %s stop", r.StartPoint), Duration: walkMinutes / 3, Distance: walkMeters / 3},
			{Mode: "transit", Instruction: fmt.Sprintf("Take %s to %s", r.RouteName, r.DestinationPoint), Duration: transitMin, Distance: haversine(srcLat, srcLng, dstLat, dstLng)},
			{Mode: "walk", Instruction: fmt.Sprintf("Walk to %s", destination), Duration: walkMinutes / 3, Distance: walkMeters / 3},
		}

		plans = append(plans, models.RoutePlan{
			ID: fmt.Sprintf("route-%d", i), Summary: r.RouteName,
			TotalMinutes: totalMin, TotalFare: fare, Congestion: congestion,
			WalkingMinutes: walkMinutes, TransitMinutes: transitMin,
			Steps: steps,
		})
	}

	// Walking-only alternative
	plans = append(plans, models.RoutePlan{
		ID: "walk-only", Summary: "Walking route",
		TotalMinutes: walkMinutes, TotalFare: 0, Congestion: "Low",
		WalkingMinutes: walkMinutes, TransitMinutes: 0,
		Steps: walkSteps,
	})

	// Rank by time
	bestIdx := 0
	bestScore := math.MaxFloat64
	for i, p := range plans {
		score := float64(p.TotalMinutes)
		if p.Congestion == "High" {
			score += 15
		} else if p.Congestion == "Medium" {
			score += 5
		}
		if score < bestScore {
			bestScore = score
			bestIdx = i
		}
	}
	if len(plans) > 0 {
		plans[bestIdx].IsRecommended = true
	}

	if userID != nil && len(plans) > 0 {
		rec := plans[bestIdx]
		var routeID *uuid.UUID
		if bestIdx < len(dbRoutes) {
			rid := dbRoutes[bestIdx].ID
			routeID = &rid
		}
		_ = NewStopsService(s.db).RecordTrip(ctx, *userID, source, destination, routeID, rec.TotalMinutes, rec.TotalFare)
	}

	return plans, nil
}

func (s *RoutesService) findMatchingRoutes(ctx context.Context, source, dest string) ([]models.Route, error) {
	rows, err := s.db.Query(ctx, `
		SELECT id, route_name, start_point, destination_point, fare, city, estimated_time, status
		FROM routes WHERE status = 'Active'
		AND (
			(LOWER(start_point) LIKE '%' || LOWER($1) || '%' OR LOWER($1) LIKE '%' || LOWER(start_point) || '%')
			AND (LOWER(destination_point) LIKE '%' || LOWER($2) || '%' OR LOWER($2) LIKE '%' || LOWER(destination_point) || '%'))
			OR (LOWER(start_point) LIKE '%' || LOWER($2) || '%' AND LOWER(destination_point) LIKE '%' || LOWER($1) || '%')
		)
		ORDER BY estimated_time LIMIT 5
	`, source, dest)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var routes []models.Route
	for rows.Next() {
		var r models.Route
		if err := rows.Scan(&r.ID, &r.RouteName, &r.StartPoint, &r.DestinationPoint, &r.Fare, &r.City, &r.EstimatedTime, &r.Status); err != nil {
			return nil, err
		}
		routes = append(routes, r)
	}

	if len(routes) == 0 {
		rows2, err := s.db.Query(ctx, `
			SELECT id, route_name, start_point, destination_point, fare, city, estimated_time, status
			FROM routes WHERE status = 'Active' ORDER BY estimated_time LIMIT 3
		`)
		if err != nil {
			return routes, nil
		}
		defer rows2.Close()
		for rows2.Next() {
			var r models.Route
			if err := rows2.Scan(&r.ID, &r.RouteName, &r.StartPoint, &r.DestinationPoint, &r.Fare, &r.City, &r.EstimatedTime, &r.Status); err != nil {
				continue
			}
			routes = append(routes, r)
		}
	}
	return routes, nil
}

func (s *RoutesService) getCongestion(ctx context.Context, routeID uuid.UUID) string {
	var level string
	err := s.db.QueryRow(ctx, `
		SELECT traffic_level FROM traffic_data WHERE route_id = $1
		ORDER BY recorded_at DESC LIMIT 1
	`, routeID).Scan(&level)
	if err != nil {
		hour := time.Now().Hour()
		if hour >= 7 && hour <= 9 || hour >= 17 && hour <= 19 {
			return "High"
		}
		if hour >= 12 && hour <= 14 {
			return "Medium"
		}
		return "Low"
	}
	return level
}

func (s *RoutesService) getWalkingRoute(srcLng, srcLat, dstLng, dstLat float64) (float64, int, []models.RouteStep, error) {
	u := fmt.Sprintf("%s/route/v1/foot/%f,%f;%f,%f?overview=false&steps=true",
		s.osrmURL, srcLng, srcLat, dstLng, dstLat)

	client := &http.Client{Timeout: 5 * time.Second}
	resp, err := client.Get(u)
	if err != nil {
		return 0, 0, nil, err
	}
	defer resp.Body.Close()

	body, _ := io.ReadAll(resp.Body)
	var result struct {
		Routes []struct {
			Duration float64 `json:"duration"`
			Distance float64 `json:"distance"`
			Legs     []struct {
				Steps []struct {
					Maneuver struct {
						Instruction string `json:"instruction"`
					} `json:"maneuver"`
					Duration float64 `json:"duration"`
					Distance float64 `json:"distance"`
				} `json:"steps"`
			} `json:"legs"`
		} `json:"routes"`
	}
	if err := json.Unmarshal(body, &result); err != nil || len(result.Routes) == 0 {
		return 0, 0, nil, fmt.Errorf("no route")
	}

	route := result.Routes[0]
	minutes := int(route.Duration/60) + 1
	var steps []models.RouteStep
	for _, leg := range route.Legs {
		for _, st := range leg.Steps {
			steps = append(steps, models.RouteStep{
				Mode: "walk", Instruction: st.Maneuver.Instruction,
				Duration: int(st.Duration/60) + 1, Distance: st.Distance,
			})
		}
	}
	return route.Distance, minutes, steps, nil
}

var addisLocations = map[string][2]float64{
	"bole": {8.9896, 38.7869}, "piazza": {9.0334, 38.7614}, "merkato": {9.0302, 38.7370},
	"mexico": {9.0105, 38.7540}, "megenagna": {9.0125, 38.8134}, "kality": {8.9350, 38.8450},
	"cmc": {9.0250, 38.8050}, "sarbet": {9.0050, 38.7350}, "4 kilo": {9.0380, 38.7580},
	"arat kilo": {9.0321, 38.7635}, "addis ababa": {9.0320, 38.7469},
}

func (s *RoutesService) geocodeAddis(place string) (float64, float64, error) {
	key := strings.ToLower(strings.TrimSpace(place))
	for k, coords := range addisLocations {
		if strings.Contains(key, k) || strings.Contains(k, key) {
			return coords[0], coords[1], nil
		}
	}
	return 9.0320, 38.7469, nil
}

func haversine(lat1, lng1, lat2, lng2 float64) float64 {
	const R = 6371000
	rad := math.Pi / 180
	dLat := (lat2 - lat1) * rad
	dLng := (lng2 - lng1) * rad
	a := math.Sin(dLat/2)*math.Sin(dLat/2) +
		math.Cos(lat1*rad)*math.Cos(lat2*rad)*math.Sin(dLng/2)*math.Sin(dLng/2)
	return R * 2 * math.Atan2(math.Sqrt(a), math.Sqrt(1-a))
}

func (s *RoutesService) AdminCreateRoute(ctx context.Context, adminID uuid.UUID, name, start, dest string, fare float64, minutes int) error {
	_, err := s.db.Exec(ctx, `
		INSERT INTO routes (route_name, start_point, destination_point, fare, estimated_time)
		VALUES ($1, $2, $3, $4, $5)
	`, name, start, dest, fare, minutes)
	if err != nil {
		return err
	}
	_, err = s.db.Exec(ctx, `
		INSERT INTO admin_audit_log (admin_id, action, entity_type, details)
		VALUES ($1, 'create_route', 'route', $2)
	`, adminID, name)
	return err
}

func (s *RoutesService) AdminDeleteRoute(ctx context.Context, adminID, routeID uuid.UUID) error {
	_, err := s.db.Exec(ctx, `DELETE FROM routes WHERE id = $1`, routeID)
	if err != nil {
		return err
	}
	_, err = s.db.Exec(ctx, `
		INSERT INTO admin_audit_log (admin_id, action, entity_type, entity_id)
		VALUES ($1, 'delete_route', 'route', $2)
	`, adminID, routeID)
	return err
}

func (s *RoutesService) SearchPlaces(query string) []map[string]interface{} {
	var results []map[string]interface{}
	q := strings.ToLower(query)
	for name, coords := range addisLocations {
		if strings.Contains(name, q) || strings.Contains(q, name) {
			display := strings.ToUpper(name[:1]) + name[1:]
			results = append(results, map[string]interface{}{
				"name": display, "lat": coords[0], "lng": coords[1],
			})
		}
	}
	return results
}

func EncodeOSRMQuery(from, to string) string {
	return url.QueryEscape(from + " to " + to)
}
