# AI Smart Transport for Addis Ababa

Smart public transportation platform for Addis Ababa — find buses, taxi stands, plan routes, and get AI-powered travel predictions.

## Features

- Interactive OpenStreetMap with nearby bus stops and taxi stands
- Route planning with fare and travel time estimates
- Heuristic AI predictions (bus ETA, taxi availability, congestion)
- Gemini-powered conversational transit assistant
- Crowdsourced stop mapping with community voting
- Admin dashboard for data management
- User profiles with trip history

## Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | Next.js 15, React, TypeScript, Tailwind, Leaflet |
| Backend | Go, Gin, JWT |
| Database | PostgreSQL + PostGIS |
| AI | Google Gemini (optional) + heuristic prediction engine |
| Maps | OpenStreetMap + OSRM |

## Quick Start (Local with Docker)

**Requirements:** Docker Desktop

```bash
cd startup
cp .env.example .env
# Optional: add GEMINI_API_KEY to .env for AI chat

docker compose up --build
```

- **Frontend:** http://localhost:3000
- **API:** http://localhost:8080
- **Admin login:** `admin@aismarttransport.et` / `admin123`

## Deploy for Free

### 1. Database — Neon (free PostgreSQL + PostGIS)

1. Create account at [neon.tech](https://neon.tech)
2. Create a project and database
3. Run in SQL editor: `CREATE EXTENSION IF NOT EXISTS postgis;`
4. Copy the connection string → `DATABASE_URL`

### 2. Backend — Render (free tier)

1. Push this repo to GitHub
2. Go to [render.com](https://render.com) → New → Blueprint
3. Connect repo (uses `render.yaml`) **or** New Web Service:
   - Root: `backend`
   - Runtime: Docker
   - Add env vars:
     - `DATABASE_URL` — Neon connection string
     - `JWT_SECRET` — random long string
     - `GEMINI_API_KEY` — from [Google AI Studio](https://aistudio.google.com)
     - `CORS_ORIGINS` — your Vercel URL (e.g. `https://your-app.vercel.app`)
4. Deploy → note API URL (e.g. `https://ai-smart-transport-api.onrender.com`)

### 3. Frontend — Vercel (free)

1. Go to [vercel.com](https://vercel.com) → Import Git repo
2. Set **Root Directory** to `frontend`
3. Add environment variable:
   - `NEXT_PUBLIC_API_URL` = your Render API URL
4. Deploy

### Alternative: Railway

Railway can host both backend and Postgres on free credits:

```bash
# Backend: connect repo, set root to /backend, add DATABASE_URL + env vars
# Frontend: deploy /frontend with NEXT_PUBLIC_API_URL
```

## API Endpoints

| Method | Endpoint | Auth |
|--------|----------|------|
| POST | `/api/auth/register` | Public |
| POST | `/api/auth/login` | Public |
| GET | `/api/stops/nearby?lat=&lng=` | Public |
| GET | `/api/routes` | Public |
| POST | `/api/routes/plan` | Optional |
| GET | `/api/predictions` | Optional |
| POST | `/api/chat` | Required |
| POST | `/api/stops/report` | Required |
| POST | `/api/stops/vote` | Required |
| GET | `/api/admin/*` | Admin |

## Project Structure

```
startup/
├── backend/          # Go REST API
│   ├── main.go
│   ├── internal/
│   └── migrations/
├── frontend/         # Next.js app
│   └── app/
├── docker-compose.yml
├── render.yaml       # Render deployment
└── .env.example
```

## Demo Accounts

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@aismarttransport.et | admin123 |

Register a normal user via the Register page for AI chat and crowdsourcing.

## Environment Variables

See `.env.example` for all variables.

## License

Academic project — Addis Ababa, Ethiopia.
