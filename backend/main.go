package main

import (
	"context"
	"log"
	"time"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"

	"github.com/ai-smart-transport/backend/internal/config"
	"github.com/ai-smart-transport/backend/internal/database"
	"github.com/ai-smart-transport/backend/internal/handlers"
	"github.com/ai-smart-transport/backend/internal/middleware"
	"github.com/ai-smart-transport/backend/internal/services"
)

func main() {
	cfg := config.Load()

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	pool, err := database.Connect(ctx, cfg.DatabaseURL)
	if err != nil {
		log.Fatalf("database: %v", err)
	}
	defer pool.Close()

	if err := database.SeedAdmin(ctx, pool); err != nil {
		log.Printf("admin seed warning: %v", err)
	}

	authSvc := services.NewAuthService(pool, cfg.JWTSecret)
	stopsSvc := services.NewStopsService(pool)
	routesSvc := services.NewRoutesService(pool, cfg.OSRMURL)
	predSvc := services.NewPredictionService(pool)
	geminiSvc := services.NewGeminiService(cfg.GeminiKey)

	h := &handlers.Handlers{
		Auth: authSvc, Stops: stopsSvc, Routes: routesSvc,
		Prediction: predSvc, Gemini: geminiSvc,
	}

	r := gin.Default()
	r.Use(cors.New(cors.Config{
		AllowOrigins:     cfg.CORSOrigins,
		AllowMethods:     []string{"GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"},
		AllowHeaders:     []string{"Origin", "Content-Type", "Authorization"},
		ExposeHeaders:    []string{"Content-Length"},
		AllowCredentials: true,
		MaxAge:           12 * time.Hour,
	}))

	r.GET("/health", h.Health)
	r.GET("/api/health", h.Health)

	api := r.Group("/api")
	{
		api.POST("/auth/register", h.Register)
		api.POST("/auth/login", h.Login)

		api.GET("/stops/nearby", h.NearbyStops)
		api.GET("/routes", h.ListRoutes)
		api.GET("/fare", h.GetFare)
		api.POST("/routes/plan", middleware.OptionalAuth(cfg.JWTSecret), h.PlanRoute)
		api.GET("/predictions", middleware.OptionalAuth(cfg.JWTSecret), h.GetPredictions)
		api.GET("/places/search", h.SearchPlaces)

		api.POST("/stops/report", middleware.AuthRequired(cfg.JWTSecret), h.SubmitStop)
		api.POST("/stops/vote", middleware.AuthRequired(cfg.JWTSecret), h.VoteStop)
		api.GET("/crowdsource/pending", h.PendingReports)

		api.POST("/chat", middleware.AuthRequired(cfg.JWTSecret), h.Chat)

		api.GET("/profile", middleware.AuthRequired(cfg.JWTSecret), h.GetProfile)
		api.PUT("/profile", middleware.AuthRequired(cfg.JWTSecret), h.UpdateProfile)

		admin := api.Group("/admin", middleware.AuthRequired(cfg.JWTSecret), middleware.AdminRequired())
		{
			admin.GET("/stats", h.AdminStats)
			admin.GET("/stops", h.AdminListStops)
			admin.POST("/stops", h.AdminCreateStop)
			admin.DELETE("/stops/:id", h.AdminDeleteStop)
			admin.PATCH("/stops/:id/verify", h.AdminVerifyStop)
			admin.POST("/routes", h.AdminCreateRoute)
			admin.DELETE("/routes/:id", h.AdminDeleteRoute)
		}
	}

	log.Printf("AI Smart Transport API listening on :%s", cfg.Port)
	if err := r.Run(":" + cfg.Port); err != nil {
		log.Fatal(err)
	}
}
