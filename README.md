## Requirements

- **CSV Upload** – Upload CSV files with real-time progress feedback via WebSocket
- **Paginated Listing** – Browse uploaded data with server-side pagination
- **Search** – Full-text search across all record fields with responsive UI
- **Validation** – Proper file type, size, and content validation
- **Real-time Collaboration** – Multiple browser sessions can view/edit the same dataset simultaneously:
  - Automatic conflict detection when uploading CSVs with overlapping records
  - Real-time diff UI showing field-level changes between old and new data
  - Conflict resolution – choose to keep existing or new data per record
  - Updates reflected in real-time (within 3 seconds) across all connected clients

## Prerequisites

- **Node.js** >= 20
- **Docker** and **Docker Compose** (for database services)

## Quick Start

## Running with Docker Compose (Full Stack)

To run the entire stack in Docker:

```bash
docker compose up --build
```

### 1. Clone and install

```bash
git clone <repo-url>
cd sciente_assignment_2
npm install
```

### 2. Start services (PostgreSQL + Redis)

```bash
docker compose up -d postgres redis
```

### 3. Run the backend

```bash
npm run dev:backend
```

The backend starts on **http://localhost:3001**.

### 4. Run the frontend

```bash
npm run dev:frontend
```

The frontend starts on **http://localhost:3000**.

### 5. Open the app

Open **http://localhost:5000** in your browser. To test real-time collaboration, open a second browser tab/window.

This starts:
- **PostgreSQL** on port 5432
- **Redis** on port 6379
- **Backend** on port 3001
- **Frontend** on port 5000


## Testing

### Run all tests

```bash
npm test
```

### Run backend tests

```bash
npm run test:backend
```

### Run frontend tests

```bash
npm run test:frontend
```

## Project Structure

```
sciente_assignment_2/
├── apps/
│   ├── backend/                  # NestJS + Fastify backend
│   │   └── src/
│   │       ├── app/              # Root module, controller, service
│   │       ├── cache/            # Redis cache module
│   │       ├── config/           # Environment configuration
│   │       ├── csv/              # CSV upload, listing, search, WebSocket gateway
│   │       │   ├── dto/          # Data transfer objects
│   │       │   ├── csv.controller.ts
│   │       │   ├── csv.service.ts
│   │       │   └── csv.gateway.ts
│   │       └── database/         # Drizzle ORM, PostgreSQL schema, provider
│   └── frontend/                 # Next.js frontend
│       └── src/
│           ├── app/              # Next.js App Router (layout, page, styles)
│           ├── components/       # React components (CsvUpload, DataTable, SearchBar, ConflictResolver)
│           ├── hooks/            # Custom hooks (useWebSocket)
│           └── services/         # API client
├── libs/
│   └── shared/                   # Shared TypeScript types and enums
├── docker-compose.yml
├── drizzle.config.ts
├── sample-data.csv               # Sample CSV for testing
└── README.md
```

## API Endpoints

| Method | Path                     | Description                   |
|--------|--------------------------|-------------------------------|
| POST   | /api/csv/upload          | Upload a CSV file             |
| GET    | /api/csv/datasets        | List all datasets             |
| GET    | /api/csv/datasets/:id    | Get a specific dataset        |
| DELETE | /api/csv/datasets/:id    | Delete a dataset              |
| GET    | /api/csv/records         | List records (paginated)      |
| GET    | /api/csv/search          | Search records                |
| POST   | /api/csv/resolve-conflict| Resolve a conflict            |
| GET    | /health                  | Health check                  |

## How-to Guide

1. Open `http://localhost:5000` in **two browser tabs**
2. In Tab 1: Upload `sample-data.csv`
3. Both tabs show the data table populate
4. In Tab 2: Upload a modified version of the CSV (change some names/emails)
5. Both tabs display the conflict resolution UI with diffs
6. Resolve conflicts in either tab – changes appear in both immediately
