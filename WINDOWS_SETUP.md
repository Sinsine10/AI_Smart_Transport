# Windows Local Setup (No Docker)

Docker is **not required** if you install the tools below manually.

## Option A — Install Docker (easiest, recommended)

1. Download **Docker Desktop**: https://www.docker.com/products/docker-desktop/
2. Install it and **restart your PC**
3. Open Docker Desktop and wait until it says "Running"
4. In PowerShell:

```powershell
cd C:\Users\Admin\Desktop\startup
docker compose up --build
```

Open http://localhost:3000

---

## Option B — Run without Docker

You need **3 things**: Node (you have it), Go, and a PostgreSQL database.

### Step 1 — Install Go

1. Download: https://go.dev/dl/ (Windows installer, e.g. `go1.22.windows-amd64.msi`)
2. Install, then **close and reopen** PowerShell
3. Verify: `go version`

### Step 2 — Free cloud database (Neon)

1. Sign up at https://neon.tech (free)
2. Create a project → copy the connection string
3. In Neon SQL editor run:

```sql
CREATE EXTENSION IF NOT EXISTS postgis;
```

4. Create `C:\Users\Admin\Desktop\startup\.env`:

```env
DATABASE_URL=postgresql://user:pass@host/db?sslmode=require
JWT_SECRET=any-long-random-string-here
GEMINI_API_KEY=
CORS_ORIGINS=http://localhost:3000
NEXT_PUBLIC_API_URL=http://localhost:8080
```

### Step 3 — Start backend (Terminal 1)

```powershell
cd C:\Users\Admin\Desktop\startup\backend
$env:DATABASE_URL="your-neon-url-here"
$env:JWT_SECRET="dev-secret"
$env:CORS_ORIGINS="http://localhost:3000"
go run .
```

API runs at http://localhost:8080

### Step 4 — Start frontend (Terminal 2)

```powershell
cd C:\Users\Admin\Desktop\startup\frontend
$env:NEXT_PUBLIC_API_URL="http://localhost:8080"
npm run dev
```

Open http://localhost:3000

**Admin login:** `admin@aismarttransport.et` / `admin123`

---

## Option C — Deploy online (no local install)

Skip local setup entirely:

1. **Neon** → database + PostGIS
2. **Render** → backend (free, uses `render.yaml`)
3. **Vercel** → frontend (free, root folder `frontend`)

See [README.md](./README.md) for full deploy steps.

---

## Right now (UI only)

If you only want to preview the interface (map/API won't fully work):

```powershell
cd C:\Users\Admin\Desktop\startup\frontend
npm run dev
```

Then open http://localhost:3000
