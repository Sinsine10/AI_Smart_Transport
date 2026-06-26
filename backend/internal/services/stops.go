package services

import (
	"context"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/ai-smart-transport/backend/internal/models"
)

type StopsService struct {
	db *pgxpool.Pool
}

func NewStopsService(db *pgxpool.Pool) *StopsService {
	return &StopsService{db: db}
}

func (s *StopsService) Nearby(ctx context.Context, lat, lng float64, stopType string, radiusMeters float64) ([]models.TransitStop, error) {
	if radiusMeters <= 0 {
		radiusMeters = 5000
	}

	query := `
		SELECT id, name, type, ST_Y(location::geometry), ST_X(location::geometry),
			COALESCE(area, ''), verified, votes, availability_status,
			ST_Distance(location::geography, ST_SetSRID(ST_MakePoint($2, $1), 4326)::geography) AS dist
		FROM transit_stops
		WHERE verified = true
			AND ST_DWithin(location::geography, ST_SetSRID(ST_MakePoint($2, $1), 4326)::geography, $3)
	`
	args := []interface{}{lat, lng, radiusMeters}
	if stopType != "" && stopType != "all" {
		query += " AND type = $4"
		args = append(args, stopType)
	}
	query += " ORDER BY dist LIMIT 50"

	rows, err := s.db.Query(ctx, query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var stops []models.TransitStop
	for rows.Next() {
		var stop models.TransitStop
		if err := rows.Scan(
			&stop.ID, &stop.Name, &stop.Type, &stop.Latitude, &stop.Longitude,
			&stop.Area, &stop.Verified, &stop.Votes, &stop.AvailabilityStatus, &stop.DistanceMeters,
		); err != nil {
			return nil, err
		}
		stop.WalkingMinutes = int(stop.DistanceMeters/80) + 1
		routes, _ := s.getStopRoutes(ctx, stop.ID)
		stop.Routes = routes
		stops = append(stops, stop)
	}
	return stops, nil
}

func (s *StopsService) getStopRoutes(ctx context.Context, stopID uuid.UUID) ([]string, error) {
	rows, err := s.db.Query(ctx, `
		SELECT r.route_name FROM routes r
		JOIN route_stops rs ON rs.route_id = r.id
		WHERE rs.stop_id = $1
	`, stopID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var names []string
	for rows.Next() {
		var n string
		if err := rows.Scan(&n); err != nil {
			return nil, err
		}
		names = append(names, n)
	}
	return names, nil
}

func (s *StopsService) GetByID(ctx context.Context, id uuid.UUID) (*models.TransitStop, error) {
	var stop models.TransitStop
	err := s.db.QueryRow(ctx, `
		SELECT id, name, type, ST_Y(location::geometry), ST_X(location::geometry),
			COALESCE(area, ''), verified, votes, availability_status
		FROM transit_stops WHERE id = $1
	`, id).Scan(
		&stop.ID, &stop.Name, &stop.Type, &stop.Latitude, &stop.Longitude,
		&stop.Area, &stop.Verified, &stop.Votes, &stop.AvailabilityStatus,
	)
	if err != nil {
		return nil, err
	}
	return &stop, nil
}

func (s *StopsService) ListAll(ctx context.Context) ([]models.TransitStop, error) {
	rows, err := s.db.Query(ctx, `
		SELECT id, name, type, ST_Y(location::geometry), ST_X(location::geometry),
			COALESCE(area, ''), verified, votes, availability_status
		FROM transit_stops ORDER BY name
	`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var stops []models.TransitStop
	for rows.Next() {
		var stop models.TransitStop
		if err := rows.Scan(
			&stop.ID, &stop.Name, &stop.Type, &stop.Latitude, &stop.Longitude,
			&stop.Area, &stop.Verified, &stop.Votes, &stop.AvailabilityStatus,
		); err != nil {
			return nil, err
		}
		stops = append(stops, stop)
	}
	return stops, nil
}

func (s *StopsService) SubmitReport(ctx context.Context, userID uuid.UUID, name, stopType string, lat, lng float64, area string) (*models.TransitStop, error) {
	var count int
	err := s.db.QueryRow(ctx, `
		SELECT COUNT(*) FROM submission_rate_limit
		WHERE user_id = $1 AND submitted_at > NOW() - INTERVAL '24 hours'
	`, userID).Scan(&count)
	if err != nil {
		return nil, err
	}
	if count >= 5 {
		return nil, fmt.Errorf("rate limit exceeded: max 5 submissions per 24 hours")
	}

	tx, err := s.db.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx)

	var stop models.TransitStop
	err = tx.QueryRow(ctx, `
		INSERT INTO transit_stops (name, type, location, area, verified, votes, created_by)
		VALUES ($1, $2, ST_SetSRID(ST_MakePoint($4, $3), 4326), $5, false, 0, $6)
		RETURNING id, name, type, ST_Y(location::geometry), ST_X(location::geometry), area, verified, votes, availability_status
	`, name, stopType, lat, lng, area, userID).Scan(
		&stop.ID, &stop.Name, &stop.Type, &stop.Latitude, &stop.Longitude,
		&stop.Area, &stop.Verified, &stop.Votes, &stop.AvailabilityStatus,
	)
	if err != nil {
		return nil, err
	}

	_, err = tx.Exec(ctx, `
		INSERT INTO crowdsource_reports (stop_id, status, net_votes, created_by)
		VALUES ($1, 'pending', 0, $2)
	`, stop.ID, userID)
	if err != nil {
		return nil, err
	}

	_, err = tx.Exec(ctx, `INSERT INTO submission_rate_limit (user_id) VALUES ($1)`, userID)
	if err != nil {
		return nil, err
	}

	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}
	return &stop, nil
}

func (s *StopsService) Vote(ctx context.Context, userID, stopID uuid.UUID, vote int) error {
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	_, err = tx.Exec(ctx, `
		INSERT INTO stop_votes (stop_id, user_id, vote) VALUES ($1, $2, $3)
		ON CONFLICT (stop_id, user_id) DO UPDATE SET vote = EXCLUDED.vote
	`, stopID, userID, vote)
	if err != nil {
		return err
	}

	var netVotes int
	err = tx.QueryRow(ctx, `
		SELECT COALESCE(SUM(vote), 0) FROM stop_votes WHERE stop_id = $1
	`, stopID).Scan(&netVotes)
	if err != nil {
		return err
	}

	verified := netVotes >= 5
	_, err = tx.Exec(ctx, `
		UPDATE transit_stops SET votes = $2, verified = $3 WHERE id = $1
	`, stopID, netVotes, verified)
	if err != nil {
		return err
	}

	status := "pending"
	if verified {
		status = "verified"
	} else if netVotes <= -3 {
		status = "rejected"
	}
	_, err = tx.Exec(ctx, `
		UPDATE crowdsource_reports SET net_votes = $2, status = $3 WHERE stop_id = $1
	`, stopID, netVotes, status)
	if err != nil {
		return err
	}

	return tx.Commit(ctx)
}

func (s *StopsService) PendingReports(ctx context.Context) ([]models.CrowdsourceReport, error) {
	rows, err := s.db.Query(ctx, `
		SELECT cr.id, cr.stop_id, cr.status, cr.net_votes, ts.name, ts.type, cr.created_at
		FROM crowdsource_reports cr
		JOIN transit_stops ts ON ts.id = cr.stop_id
		WHERE cr.status = 'pending'
		ORDER BY cr.created_at DESC
	`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var reports []models.CrowdsourceReport
	for rows.Next() {
		var r models.CrowdsourceReport
		if err := rows.Scan(&r.ID, &r.StopID, &r.Status, &r.NetVotes, &r.StopName, &r.StopType, &r.CreatedAt); err != nil {
			return nil, err
		}
		reports = append(reports, r)
	}
	return reports, nil
}

func (s *StopsService) AdminVerify(ctx context.Context, adminID, stopID uuid.UUID, verified bool) error {
	status := "rejected"
	if verified {
		status = "verified"
	}
	_, err := s.db.Exec(ctx, `
		UPDATE transit_stops SET verified = $2 WHERE id = $1
	`, stopID, verified)
	if err != nil {
		return err
	}
	_, err = s.db.Exec(ctx, `
		UPDATE crowdsource_reports SET status = $2 WHERE stop_id = $1
	`, stopID, status)
	if err != nil {
		return err
	}
	_, err = s.db.Exec(ctx, `
		INSERT INTO admin_audit_log (admin_id, action, entity_type, entity_id, details)
		VALUES ($1, $2, 'transit_stop', $3, $4)
	`, adminID, map[bool]string{true: "verify", false: "reject"}[verified], stopID, status)
	return err
}

func (s *StopsService) CreateStop(ctx context.Context, adminID uuid.UUID, name, stopType string, lat, lng float64, area string) error {
	_, err := s.db.Exec(ctx, `
		INSERT INTO transit_stops (name, type, location, area, verified, votes, created_by)
		VALUES ($1, $2, ST_SetSRID(ST_MakePoint($4, $3), 4326), $5, true, 0, $6)
	`, name, stopType, lat, lng, area, adminID)
	if err != nil {
		return err
	}
	_, err = s.db.Exec(ctx, `
		INSERT INTO admin_audit_log (admin_id, action, entity_type, details)
		VALUES ($1, 'create_stop', 'transit_stop', $2)
	`, adminID, name)
	return err
}

func (s *StopsService) DeleteStop(ctx context.Context, adminID, stopID uuid.UUID) error {
	_, err := s.db.Exec(ctx, `DELETE FROM transit_stops WHERE id = $1`, stopID)
	if err != nil {
		return err
	}
	_, err = s.db.Exec(ctx, `
		INSERT INTO admin_audit_log (admin_id, action, entity_type, entity_id)
		VALUES ($1, 'delete_stop', 'transit_stop', $2)
	`, adminID, stopID)
	return err
}

func (s *StopsService) HasDataNearby(ctx context.Context, lat, lng float64) (bool, error) {
	var count int
	err := s.db.QueryRow(ctx, `
		SELECT COUNT(*) FROM transit_stops
		WHERE verified = true
		AND ST_DWithin(location::geography, ST_SetSRID(ST_MakePoint($2, $1), 4326)::geography, 10000)
	`, lat, lng).Scan(&count)
	return count > 0, err
}

func (s *StopsService) RecordTrip(ctx context.Context, userID uuid.UUID, origin, destination string, routeID *uuid.UUID, duration int, fare float64) error {
	_, err := s.db.Exec(ctx, `
		INSERT INTO trips (user_id, origin, destination, route_id, duration, fare)
		VALUES ($1, $2, $3, $4, $5, $6)
	`, userID, origin, destination, routeID, duration, fare)
	return err
}

func (s *StopsService) GetStats(ctx context.Context) (*models.AdminStats, error) {
	var stats models.AdminStats
	err := s.db.QueryRow(ctx, `SELECT COUNT(*) FROM users`).Scan(&stats.TotalUsers)
	if err != nil {
		return nil, err
	}
	err = s.db.QueryRow(ctx, `SELECT COUNT(*) FROM transit_stops`).Scan(&stats.TotalStops)
	if err != nil {
		return nil, err
	}
	err = s.db.QueryRow(ctx, `SELECT COUNT(*) FROM routes`).Scan(&stats.TotalRoutes)
	if err != nil {
		return nil, err
	}
	err = s.db.QueryRow(ctx, `SELECT COUNT(*) FROM crowdsource_reports WHERE status = 'pending'`).Scan(&stats.PendingReports)
	if err != nil {
		return nil, err
	}
	return &stats, nil
}

func NowHour() int { return time.Now().Hour() }
