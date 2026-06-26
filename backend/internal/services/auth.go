package services

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"golang.org/x/crypto/bcrypt"

	"github.com/ai-smart-transport/backend/internal/middleware"
	"github.com/ai-smart-transport/backend/internal/models"
)

type AuthService struct {
	db     *pgxpool.Pool
	secret string
}

func NewAuthService(db *pgxpool.Pool, secret string) *AuthService {
	return &AuthService{db: db, secret: secret}
}

func (s *AuthService) Register(ctx context.Context, name, email, phone, password string) (*models.User, string, error) {
	hash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		return nil, "", err
	}

	var phonePtr *string
	if phone != "" {
		phonePtr = &phone
	}

	var user models.User
	err = s.db.QueryRow(ctx, `
		INSERT INTO users (name, email, phone, password_hash)
		VALUES ($1, $2, $3, $4)
		RETURNING id, name, email, phone, role, contribution_score, preferred_transport, created_at
	`, name, email, phonePtr, string(hash)).Scan(
		&user.ID, &user.Name, &user.Email, &user.Phone, &user.Role,
		&user.ContributionScore, &user.PreferredTransport, &user.CreatedAt,
	)
	if err != nil {
		return nil, "", fmt.Errorf("register: %w", err)
	}

	token, err := s.generateToken(user)
	return &user, token, err
}

func (s *AuthService) Login(ctx context.Context, email, password string) (*models.User, string, error) {
	var user models.User
	var hash string
	err := s.db.QueryRow(ctx, `
		SELECT id, name, email, phone, password_hash, role, contribution_score, preferred_transport, created_at
		FROM users WHERE email = $1
	`, email).Scan(
		&user.ID, &user.Name, &user.Email, &user.Phone, &hash, &user.Role,
		&user.ContributionScore, &user.PreferredTransport, &user.CreatedAt,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, "", errors.New("invalid email or password")
		}
		return nil, "", err
	}

	if err := bcrypt.CompareHashAndPassword([]byte(hash), []byte(password)); err != nil {
		return nil, "", errors.New("invalid email or password")
	}

	token, err := s.generateToken(user)
	return &user, token, err
}

func (s *AuthService) generateToken(user models.User) (string, error) {
	claims := middleware.Claims{
		UserID: user.ID,
		Email:  user.Email,
		Role:   user.Role,
		RegisteredClaims: jwt.RegisteredClaims{
			ExpiresAt: jwt.NewNumericDate(time.Now().Add(72 * time.Hour)),
			IssuedAt:  jwt.NewNumericDate(time.Now()),
		},
	}
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	return token.SignedString([]byte(s.secret))
}

func (s *AuthService) GetProfile(ctx context.Context, userID uuid.UUID) (*models.User, error) {
	var user models.User
	var homeLat, homeLng, workLat, workLng *float64
	err := s.db.QueryRow(ctx, `
		SELECT id, name, email, phone, role, contribution_score, preferred_transport, created_at,
			ST_Y(home_location::geometry), ST_X(home_location::geometry),
			ST_Y(work_location::geometry), ST_X(work_location::geometry)
		FROM users WHERE id = $1
	`, userID).Scan(
		&user.ID, &user.Name, &user.Email, &user.Phone, &user.Role,
		&user.ContributionScore, &user.PreferredTransport, &user.CreatedAt,
		&homeLat, &homeLng, &workLat, &workLng,
	)
	if err != nil {
		return nil, err
	}
	user.HomeLat, user.HomeLng = homeLat, homeLng
	user.WorkLat, user.WorkLng = workLat, workLng
	return &user, nil
}

func (s *AuthService) UpdateProfile(ctx context.Context, userID uuid.UUID, preferred string, homeLat, homeLng, workLat, workLng *float64) error {
	_, err := s.db.Exec(ctx, `
		UPDATE users SET
			preferred_transport = COALESCE(NULLIF($2, ''), preferred_transport),
			home_location = CASE WHEN $3::float8 IS NOT NULL AND $4::float8 IS NOT NULL
				THEN ST_SetSRID(ST_MakePoint($4, $3), 4326) ELSE home_location END,
			work_location = CASE WHEN $5::float8 IS NOT NULL AND $6::float8 IS NOT NULL
				THEN ST_SetSRID(ST_MakePoint($6, $5), 4326) ELSE work_location END
		WHERE id = $1
	`, userID, preferred, homeLat, homeLng, workLat, workLng)
	return err
}

func (s *AuthService) GetTripHistory(ctx context.Context, userID uuid.UUID) ([]models.Trip, error) {
	rows, err := s.db.Query(ctx, `
		SELECT t.id, t.origin, t.destination, COALESCE(r.route_name, ''), t.duration, t.fare, t.timestamp
		FROM trips t
		LEFT JOIN routes r ON r.id = t.route_id
		WHERE t.user_id = $1
		ORDER BY t.timestamp DESC LIMIT 20
	`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var trips []models.Trip
	for rows.Next() {
		var t models.Trip
		if err := rows.Scan(&t.ID, &t.Origin, &t.Destination, &t.RouteName, &t.Duration, &t.Fare, &t.Timestamp); err != nil {
			return nil, err
		}
		trips = append(trips, t)
	}
	return trips, nil
}
