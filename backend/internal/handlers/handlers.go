package handlers

import (
	"fmt"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"

	"github.com/ai-smart-transport/backend/internal/middleware"
	"github.com/ai-smart-transport/backend/internal/services"
)

type Handlers struct {
	Auth       *services.AuthService
	Stops      *services.StopsService
	Routes     *services.RoutesService
	Prediction *services.PredictionService
	Gemini     *services.GeminiService
}

func (h *Handlers) Health(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{"status": "ok", "service": "ai-smart-transport"})
}

func (h *Handlers) Register(c *gin.Context) {
	var req struct {
		Name     string `json:"name" binding:"required"`
		Email    string `json:"email" binding:"required,email"`
		Phone    string `json:"phone"`
		Password string `json:"password" binding:"required,min=6"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	user, token, err := h.Auth.Register(c.Request.Context(), req.Name, req.Email, req.Phone, req.Password)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusCreated, gin.H{"user": user, "token": token})
}

func (h *Handlers) Login(c *gin.Context) {
	var req struct {
		Email    string `json:"email" binding:"required,email"`
		Password string `json:"password" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	user, token, err := h.Auth.Login(c.Request.Context(), req.Email, req.Password)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"user": user, "token": token})
}

func (h *Handlers) NearbyStops(c *gin.Context) {
	var req struct {
		Lat  float64 `form:"lat" binding:"required"`
		Lng  float64 `form:"lng" binding:"required"`
		Type string  `form:"type"`
	}
	if err := c.ShouldBindQuery(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	stops, err := h.Stops.Nearby(c.Request.Context(), req.Lat, req.Lng, req.Type, 5000)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	hasData, _ := h.Stops.HasDataNearby(c.Request.Context(), req.Lat, req.Lng)
	resp := gin.H{"stops": stops, "count": len(stops)}
	if !hasData {
		resp["empty_region_message"] = "This area hasn't been mapped yet. Help your community by adding the first transit stop."
	}
	c.JSON(http.StatusOK, resp)
}

func (h *Handlers) ListRoutes(c *gin.Context) {
	routes, err := h.Routes.List(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"routes": routes})
}

func (h *Handlers) GetFare(c *gin.Context) {
	routeID, err := uuid.Parse(c.Query("route_id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid route_id"})
		return
	}
	transportType := c.DefaultQuery("transport_type", "bus")
	fare, err := h.Routes.GetFare(c.Request.Context(), routeID, transportType)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Fare data currently unavailable for this region."})
		return
	}
	c.JSON(http.StatusOK, gin.H{"fare": fare, "currency": "ETB", "transport_type": transportType})
}

func (h *Handlers) PlanRoute(c *gin.Context) {
	var req struct {
		Source      string `json:"source" binding:"required"`
		Destination string `json:"destination" binding:"required"`
		Transport   string `json:"transport_type"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if req.Transport == "" {
		req.Transport = "bus"
	}

	var userID *uuid.UUID
	if id, ok := middleware.GetUserID(c); ok {
		userID = &id
	}

	plans, err := h.Routes.Plan(c.Request.Context(), userID, req.Source, req.Destination, req.Transport)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"plans": plans})
}

func (h *Handlers) GetPredictions(c *gin.Context) {
	lat := parseFloat(c.Query("lat"), 9.032)
	lng := parseFloat(c.Query("lng"), 38.747)

	var stopID, routeID *uuid.UUID
	if s := c.Query("stop_id"); s != "" {
		if id, err := uuid.Parse(s); err == nil {
			stopID = &id
		}
	}
	if r := c.Query("route_id"); r != "" {
		if id, err := uuid.Parse(r); err == nil {
			routeID = &id
		}
	}

	var userID *uuid.UUID
	if id, ok := middleware.GetUserID(c); ok {
		userID = &id
	}

	prediction, err := h.Prediction.Predict(c.Request.Context(), userID, stopID, routeID, lat, lng)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	explain := c.Query("explain") == "true"
	resp := gin.H{"prediction": prediction}
	if explain {
		msg, _ := h.Gemini.ExplainPrediction(c.Request.Context(), prediction, "Addis Ababa transit")
		resp["explanation"] = msg
	}
	c.JSON(http.StatusOK, resp)
}

func (h *Handlers) Chat(c *gin.Context) {
	var req struct {
		Message string `json:"message" binding:"required"`
		Lat     float64 `json:"lat"`
		Lng     float64 `json:"lng"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	var userID *uuid.UUID
	if id, ok := middleware.GetUserID(c); ok {
		userID = &id
	}

	prediction, _ := h.Prediction.Predict(c.Request.Context(), userID, nil, nil, req.Lat, req.Lng)
	reply, err := h.Gemini.Chat(c.Request.Context(), req.Message, prediction)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"reply": reply})
}

func (h *Handlers) SubmitStop(c *gin.Context) {
	userID, ok := middleware.GetUserID(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "authentication required"})
		return
	}

	var req struct {
		Name  string  `json:"name" binding:"required"`
		Type  string  `json:"type" binding:"required"`
		Lat   float64 `json:"lat" binding:"required"`
		Lng   float64 `json:"lng" binding:"required"`
		Area  string  `json:"area"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if req.Type != "bus_stop" && req.Type != "taxi_stand" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "type must be bus_stop or taxi_stand"})
		return
	}

	stop, err := h.Stops.SubmitReport(c.Request.Context(), userID, req.Name, req.Type, req.Lat, req.Lng, req.Area)
	if err != nil {
		c.JSON(http.StatusTooManyRequests, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusCreated, gin.H{"stop": stop, "message": "Submission pending community verification"})
}

func (h *Handlers) VoteStop(c *gin.Context) {
	userID, ok := middleware.GetUserID(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "authentication required"})
		return
	}

	var req struct {
		StopID uuid.UUID `json:"stop_id" binding:"required"`
		Vote   int       `json:"vote" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if req.Vote != 1 && req.Vote != -1 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "vote must be 1 or -1"})
		return
	}

	if err := h.Stops.Vote(c.Request.Context(), userID, req.StopID, req.Vote); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "vote recorded"})
}

func (h *Handlers) GetProfile(c *gin.Context) {
	userID, ok := middleware.GetUserID(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "authentication required"})
		return
	}
	user, err := h.Auth.GetProfile(c.Request.Context(), userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	trips, _ := h.Auth.GetTripHistory(c.Request.Context(), userID)
	c.JSON(http.StatusOK, gin.H{"user": user, "trips": trips})
}

func (h *Handlers) UpdateProfile(c *gin.Context) {
	userID, ok := middleware.GetUserID(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "authentication required"})
		return
	}
	var req struct {
		PreferredTransport string   `json:"preferred_transport"`
		HomeLat            *float64 `json:"home_lat"`
		HomeLng            *float64 `json:"home_lng"`
		WorkLat            *float64 `json:"work_lat"`
		WorkLng            *float64 `json:"work_lng"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if err := h.Auth.UpdateProfile(c.Request.Context(), userID, req.PreferredTransport, req.HomeLat, req.HomeLng, req.WorkLat, req.WorkLng); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "profile updated"})
}

func (h *Handlers) PendingReports(c *gin.Context) {
	reports, err := h.Stops.PendingReports(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"reports": reports})
}

func (h *Handlers) AdminStats(c *gin.Context) {
	stats, err := h.Stops.GetStats(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, stats)
}

func (h *Handlers) AdminCreateStop(c *gin.Context) {
	adminID, _ := middleware.GetUserID(c)
	var req struct {
		Name string  `json:"name" binding:"required"`
		Type string  `json:"type" binding:"required"`
		Lat  float64 `json:"lat" binding:"required"`
		Lng  float64 `json:"lng" binding:"required"`
		Area string  `json:"area"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if err := h.Stops.CreateStop(c.Request.Context(), adminID, req.Name, req.Type, req.Lat, req.Lng, req.Area); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusCreated, gin.H{"message": "stop created"})
}

func (h *Handlers) AdminDeleteStop(c *gin.Context) {
	adminID, _ := middleware.GetUserID(c)
	stopID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid id"})
		return
	}
	if err := h.Stops.DeleteStop(c.Request.Context(), adminID, stopID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "stop deleted"})
}

func (h *Handlers) AdminVerifyStop(c *gin.Context) {
	adminID, _ := middleware.GetUserID(c)
	stopID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid id"})
		return
	}
	var req struct {
		Verified bool `json:"verified"`
	}
	_ = c.ShouldBindJSON(&req)
	if err := h.Stops.AdminVerify(c.Request.Context(), adminID, stopID, req.Verified); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "stop updated"})
}

func (h *Handlers) AdminCreateRoute(c *gin.Context) {
	adminID, _ := middleware.GetUserID(c)
	var req struct {
		Name    string  `json:"name" binding:"required"`
		Start   string  `json:"start" binding:"required"`
		Dest    string  `json:"destination" binding:"required"`
		Fare    float64 `json:"fare"`
		Minutes int     `json:"minutes"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if err := h.Routes.AdminCreateRoute(c.Request.Context(), adminID, req.Name, req.Start, req.Dest, req.Fare, req.Minutes); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusCreated, gin.H{"message": "route created"})
}

func (h *Handlers) AdminDeleteRoute(c *gin.Context) {
	adminID, _ := middleware.GetUserID(c)
	routeID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid id"})
		return
	}
	if err := h.Routes.AdminDeleteRoute(c.Request.Context(), adminID, routeID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "route deleted"})
}

func (h *Handlers) AdminListStops(c *gin.Context) {
	stops, err := h.Stops.ListAll(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"stops": stops})
}

func (h *Handlers) SearchPlaces(c *gin.Context) {
	q := c.Query("q")
	results := h.Routes.SearchPlaces(q)
	c.JSON(http.StatusOK, gin.H{"places": results})
}

func parseFloat(s string, def float64) float64 {
	if s == "" {
		return def
	}
	var f float64
	if _, err := fmt.Sscanf(s, "%f", &f); err != nil {
		return def
	}
	return f
}
