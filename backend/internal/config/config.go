package config

import (
	"os"
	"strings"
)

type Config struct {
	Port        string
	DatabaseURL string
	JWTSecret   string
	GeminiKey   string
	OSRMURL     string
	CORSOrigins []string
}

func Load() Config {
	origins := os.Getenv("CORS_ORIGINS")
	if origins == "" {
		origins = "http://localhost:3000"
	}

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	osrm := os.Getenv("OSRM_URL")
	if osrm == "" {
		osrm = "https://router.project-osrm.org"
	}

	jwt := os.Getenv("JWT_SECRET")
	if jwt == "" {
		jwt = "dev-secret-change-in-production"
	}

	return Config{
		Port:        port,
		DatabaseURL: os.Getenv("DATABASE_URL"),
		JWTSecret:   jwt,
		GeminiKey:   os.Getenv("GEMINI_API_KEY"),
		OSRMURL:     strings.TrimRight(osrm, "/"),
		CORSOrigins: strings.Split(origins, ","),
	}
}
