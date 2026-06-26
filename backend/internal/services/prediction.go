package services

import (
	"context"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/ai-smart-transport/backend/internal/models"
)

type PredictionService struct {
	db *pgxpool.Pool
}

func NewPredictionService(db *pgxpool.Pool) *PredictionService {
	return &PredictionService{db: db}
}

func (s *PredictionService) Predict(ctx context.Context, userID *uuid.UUID, stopID, routeID *uuid.UUID, lat, lng float64) (*models.PredictionResult, error) {
	now := time.Now()
	hour := now.Hour()
	weekday := now.Weekday()

	busWait := s.heuristicBusETA(hour, weekday)
	taxiWait, taxiAvail := s.heuristicTaxi(hour, weekday, lat, lng)
	congestion := s.heuristicCongestion(hour, weekday)

	if routeID != nil {
		var level string
		err := s.db.QueryRow(ctx, `
			SELECT traffic_level FROM traffic_data WHERE route_id = $1 ORDER BY recorded_at DESC LIMIT 1
		`, routeID).Scan(&level)
		if err == nil {
			congestion = level
		}
	}

	if stopID != nil {
		var stopType string
		_ = s.db.QueryRow(ctx, `SELECT type FROM transit_stops WHERE id = $1`, stopID).Scan(&stopType)
		if stopType == "taxi_stand" {
			var status string
			_ = s.db.QueryRow(ctx, `SELECT availability_status FROM transit_stops WHERE id = $1`, stopID).Scan(&status)
			if status == "Busy" {
				taxiWait += 10
				taxiAvail = "Low"
			} else if status == "Available" {
				taxiWait = max(2, taxiWait-5)
				taxiAvail = "High"
			}
		}
	}

	result := &models.PredictionResult{
		BusETA:           fmt.Sprintf("%d minutes", busWait),
		TaxiAvailability: taxiAvail,
		TaxiWaitMinutes:  taxiWait,
		Congestion:       congestion,
		Confidence:       "medium",
	}

	if userID != nil {
		_, _ = s.db.Exec(ctx, `
			INSERT INTO predictions (user_id, route_id, prediction_type, predicted_value)
			VALUES ($1, $2, 'combined', $3)
		`, userID, routeID, fmt.Sprintf("bus:%s,taxi:%s,congestion:%s", result.BusETA, taxiAvail, congestion))
	}

	return result, nil
}

func (s *PredictionService) heuristicBusETA(hour int, weekday time.Weekday) int {
	base := 12
	if hour >= 7 && hour <= 9 {
		base = 25
	} else if hour >= 17 && hour <= 19 {
		base = 22
	} else if hour >= 12 && hour <= 14 {
		base = 18
	}
	if weekday == time.Saturday || weekday == time.Sunday {
		base -= 5
	}
	if base < 5 {
		base = 5
	}
	return base
}

func (s *PredictionService) heuristicTaxi(hour int, weekday time.Weekday, lat, lng float64) (int, string) {
	wait := 8
	avail := "Medium"
	if hour >= 7 && hour <= 9 || hour >= 17 && hour <= 19 {
		wait = 15
		avail = "Low"
	} else if hour >= 10 && hour <= 16 {
		wait = 5
		avail = "High"
	}
	if lat > 8.98 && lng > 38.78 {
		wait -= 2
		avail = "High"
	}
	if wait < 3 {
		wait = 3
	}
	return wait, avail
}

func (s *PredictionService) heuristicCongestion(hour int, weekday time.Weekday) string {
	if hour >= 7 && hour <= 9 || hour >= 17 && hour <= 19 {
		return "High"
	}
	if hour >= 12 && hour <= 14 {
		return "Medium"
	}
	if weekday == time.Saturday {
		return "Medium"
	}
	return "Low"
}

func max(a, b int) int {
	if a > b {
		return a
	}
	return b
}
