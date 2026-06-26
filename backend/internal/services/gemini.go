package services

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"time"

	"github.com/ai-smart-transport/backend/internal/models"
)

type GeminiService struct {
	apiKey string
}

func NewGeminiService(apiKey string) *GeminiService {
	return &GeminiService{apiKey: apiKey}
}

func (s *GeminiService) ExplainPrediction(ctx context.Context, prediction *models.PredictionResult, contextInfo string) (string, error) {
	prompt := fmt.Sprintf(`You are a helpful transit assistant for Addis Ababa, Ethiopia.
Explain the following transport predictions in plain, friendly language (2-3 sentences).
Do NOT change the numbers — only explain them.

Predictions:
- Bus ETA: %s
- Taxi availability: %s (wait ~%d minutes)
- Congestion: %s
- Confidence: %s

Context: %s`, prediction.BusETA, prediction.TaxiAvailability, prediction.TaxiWaitMinutes,
		prediction.Congestion, prediction.Confidence, contextInfo)

	return s.chat(ctx, prompt)
}

func (s *GeminiService) Chat(ctx context.Context, message string, prediction *models.PredictionResult) (string, error) {
	contextInfo := "No active predictions."
	if prediction != nil {
		contextInfo = fmt.Sprintf("Current predictions - Bus: %s, Taxi: %s (%d min wait), Congestion: %s",
			prediction.BusETA, prediction.TaxiAvailability, prediction.TaxiWaitMinutes, prediction.Congestion)
	}

	prompt := fmt.Sprintf(`You are an AI transit assistant for Addis Ababa, Ethiopia.
Help commuters with buses, minibuses, taxis, and routes in Addis Ababa.
Be concise, practical, and friendly. If you don't know something, say so.

%s

User question: %s`, contextInfo, message)

	return s.chat(ctx, prompt)
}

func (s *GeminiService) chat(ctx context.Context, prompt string) (string, error) {
	if s.apiKey == "" {
		return s.fallbackResponse(prompt), nil
	}

	url := fmt.Sprintf("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=%s", s.apiKey)

	body := map[string]interface{}{
		"contents": []map[string]interface{}{
			{"parts": []map[string]string{{"text": prompt}}},
		},
		"generationConfig": map[string]interface{}{
			"temperature":     0.7,
			"maxOutputTokens": 512,
		},
	}
	jsonBody, _ := json.Marshal(body)

	req, err := http.NewRequestWithContext(ctx, "POST", url, bytes.NewReader(jsonBody))
	if err != nil {
		return s.fallbackResponse(prompt), nil
	}
	req.Header.Set("Content-Type", "application/json")

	client := &http.Client{Timeout: 10 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return s.fallbackResponse(prompt), nil
	}
	defer resp.Body.Close()

	respBody, _ := io.ReadAll(resp.Body)
	if resp.StatusCode != http.StatusOK {
		return s.fallbackResponse(prompt), nil
	}

	var result struct {
		Candidates []struct {
			Content struct {
				Parts []struct {
					Text string `json:"text"`
				} `json:"parts"`
			} `json:"content"`
		} `json:"candidates"`
	}
	if err := json.Unmarshal(respBody, &result); err != nil || len(result.Candidates) == 0 {
		return s.fallbackResponse(prompt), nil
	}

	text := result.Candidates[0].Content.Parts[0].Text
	if text == "" {
		return s.fallbackResponse(prompt), nil
}
	return text, nil
}

func (s *GeminiService) fallbackResponse(prompt string) string {
	return "Based on current conditions in Addis Ababa: buses typically arrive within 12-25 minutes depending on rush hour. " +
		"Taxi availability is moderate — expect about 8 minutes wait. Traffic congestion is variable; consider leaving earlier during peak hours (7-9 AM, 5-7 PM). " +
		"(Add GEMINI_API_KEY for AI-powered personalized responses.)"
}
