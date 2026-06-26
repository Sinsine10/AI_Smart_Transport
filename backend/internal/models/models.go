package models

import (
	"time"

	"github.com/google/uuid"
)

type User struct {
	ID                uuid.UUID  `json:"id"`
	Name              string     `json:"name"`
	Email             string     `json:"email"`
	Phone             *string    `json:"phone,omitempty"`
	PasswordHash      string     `json:"-"`
	Role              string     `json:"role"`
	ContributionScore int        `json:"contribution_score"`
	HomeLat           *float64   `json:"home_lat,omitempty"`
	HomeLng           *float64   `json:"home_lng,omitempty"`
	WorkLat           *float64   `json:"work_lat,omitempty"`
	WorkLng           *float64   `json:"work_lng,omitempty"`
	PreferredTransport string    `json:"preferred_transport"`
	CreatedAt         time.Time  `json:"created_at"`
}

type TransitStop struct {
	ID                 uuid.UUID `json:"id"`
	Name               string    `json:"name"`
	Type               string    `json:"type"`
	Latitude           float64   `json:"latitude"`
	Longitude          float64   `json:"longitude"`
	Area               string    `json:"area"`
	Verified           bool      `json:"verified"`
	Votes              int       `json:"votes"`
	AvailabilityStatus string    `json:"availability_status"`
	DistanceMeters     float64   `json:"distance_meters,omitempty"`
	WalkingMinutes     int       `json:"walking_minutes,omitempty"`
	Routes             []string  `json:"routes,omitempty"`
}

type Route struct {
	ID              uuid.UUID `json:"id"`
	RouteName       string    `json:"route_name"`
	StartPoint      string    `json:"start_point"`
	DestinationPoint string   `json:"destination_point"`
	Fare            float64   `json:"fare"`
	City            string    `json:"city"`
	EstimatedTime   int       `json:"estimated_time"`
	Status          string    `json:"status"`
}

type RoutePlan struct {
	ID              string          `json:"id"`
	Summary         string          `json:"summary"`
	TotalMinutes    int             `json:"total_minutes"`
	TotalFare       float64         `json:"total_fare"`
	Congestion      string          `json:"congestion"`
	WalkingMinutes  int             `json:"walking_minutes"`
	TransitMinutes  int             `json:"transit_minutes"`
	IsRecommended   bool            `json:"is_recommended"`
	Steps           []RouteStep     `json:"steps"`
}

type RouteStep struct {
	Mode        string  `json:"mode"`
	Instruction string  `json:"instruction"`
	Duration    int     `json:"duration_minutes"`
	Distance    float64 `json:"distance_meters"`
}

type PredictionResult struct {
	BusETA           string  `json:"bus_eta"`
	TaxiAvailability string  `json:"taxi_availability"`
	TaxiWaitMinutes  int     `json:"taxi_wait_minutes"`
	Congestion       string  `json:"congestion"`
	Confidence       string  `json:"confidence"`
}

type ChatResponse struct {
	Reply string `json:"reply"`
}

type CrowdsourceReport struct {
	ID        uuid.UUID `json:"id"`
	StopID    uuid.UUID `json:"stop_id"`
	Status    string    `json:"status"`
	NetVotes  int       `json:"net_votes"`
	StopName  string    `json:"stop_name,omitempty"`
	StopType  string    `json:"stop_type,omitempty"`
	CreatedAt time.Time `json:"created_at"`
}

type Trip struct {
	ID          uuid.UUID `json:"id"`
	Origin      string    `json:"origin"`
	Destination string    `json:"destination"`
	RouteName   string    `json:"route_name,omitempty"`
	Duration    int       `json:"duration"`
	Fare        float64   `json:"fare"`
	Timestamp   time.Time `json:"timestamp"`
}

type AdminStats struct {
	TotalUsers  int `json:"total_users"`
	TotalStops  int `json:"total_stops"`
	TotalRoutes int `json:"total_routes"`
	PendingReports int `json:"pending_reports"`
}
