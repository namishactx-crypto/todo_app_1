# Architecture — Basic Todo Application

## Overview

The application follows a classic **decoupled full-stack** architecture: a Python backend
exposes a RESTful JSON API and a single-page React frontend consumes it from the browser.
No build step is required for the frontend — React is loaded from CDN and all components
are written with `React.createElement` (no JSX / Babel transpilation).

---

## Stack

| Layer      | Technology                   | Role                                      |
|------------|------------------------------|-------------------------------------------|
| Frontend   | React 17 (CDN, no build)     | SPA, state management, optimistic UI      |
| HTTP client| Fetch API                    | REST calls from browser to FastAPI        |
| Backend    | FastAPI (Python 3.9+)        | RESTful JSON API, OpenAPI/Swagger docs    |
| ORM        | SQLAlchemy 2.x               | Model declarations, session management    |
| Database   | SQLite (dev) / PostgreSQL    | Persistent task storage                   |

---

## Frontend Architecture

```
index.html
  └── app.js (vanilla JS + React.createElement — no JSX/Babel)
        ├── Pure utility functions  ← exported for Jest unit tests
        ├── API layer               ← thin wrappers around Fetch
        └── React component tree
              App                  ← root state owner
              ├── Notification     ← toast (auto-dismiss 3 s)
              ├── header           ← logo + pending/done stats
              ├── main
              │     ├── TaskForm   ← add-task input + description
              │     ├── FilterBar  ← All / Pending / Completed tabs
              │     └── TaskList
              │           └── TaskItem (× N)
              │                 └── EditForm  (inline, when editing)
              └── footer
```

### Optimistic UI

Every mutation (create, update, delete, toggle) follows a three-step pattern:

1. **Apply** the change immediately to local React state.
2. **Fire** the API request in the background.
3. **Commit** the server response on success, or **revert** the local state on failure and show a toast notification.

This keeps the interface snappy even on slow networks.

---

## Backend Architecture

```
FastAPI app
  ├── CORS middleware  (allow * origins in dev; restrict in prod)
  ├── GET    /tasks           → return all Task rows
  ├── POST   /tasks           → insert new Task, return saved row
  ├── PUT    /tasks/{id}      → full update of Task, return updated row
  ├── DELETE /tasks/{id}      → delete Task row, return 204
  └── GET    /docs            → auto-generated Swagger UI
```

### SQLAlchemy model

```python
class Task(Base):
    __tablename__ = "tasks"

    id          = Column(Integer, primary_key=True, index=True)
    title       = Column(String(200), nullable=False)
    description = Column(Text, nullable=True)
    completed   = Column(Boolean, default=False)
    created_at  = Column(DateTime, default=datetime.utcnow)
```

### Running the backend (quick-start)

```bash
pip install fastapi uvicorn sqlalchemy
uvicorn main:app --reload --port 8000
```

Create `main.py` with the FastAPI app, CORS configuration, SQLAlchemy engine
(`sqlite:///./todos.db`), and the four CRUD endpoints listed above.

---

## API Contract

| Method | Endpoint        | Request body            | Success response          |
|--------|-----------------|-------------------------|---------------------------|
| GET    | `/tasks`        | —                       | `200` array of Task       |
| POST   | `/tasks`        | `{title, description?}` | `201` Task                |
| PUT    | `/tasks/{id}`   | `{title, description?, completed}` | `200` Task    |
| DELETE | `/tasks/{id}`   | —                       | `204` No Content          |

Task JSON shape:

```json
{
  "id": 1,
  "title": "Buy groceries",
  "description": "Milk, eggs, bread",
  "completed": false,
  "created_at": "2026-05-11T09:30:00"
}
```

---

## System Architecture Diagram

```mermaid
graph TB
    subgraph Browser["Browser (index.html + style.css + app.js)"]
        direction TB
        A["App (root state)"]
        A --> TF["TaskForm"]
        A --> FB["FilterBar"]
        A --> TL["TaskList"]
        TL --> TI["TaskItem × N"]
        TI --> EF["EditForm (inline)"]
        A --> NT["Notification toast"]
    end

    subgraph APILayer["API Layer (Fetch — app.js)"]
        direction TB
        F1["apiFetchTasks()  — GET /tasks"]
        F2["apiCreateTask()  — POST /tasks"]
        F3["apiUpdateTask()  — PUT /tasks/{id}"]
        F4["apiDeleteTask()  — DELETE /tasks/{id}"]
    end

    subgraph Backend["Backend (FastAPI · Python)"]
        direction TB
        B1["GET  /tasks"]
        B2["POST /tasks"]
        B3["PUT  /tasks/{id}"]
        B4["DELETE /tasks/{id}"]
        ORM["SQLAlchemy ORM"]
        DB[("SQLite / PostgreSQL")]
    end

    Browser -- "optimistic state update\nthen async fetch" --> APILayer
    APILayer -- "HTTP/JSON" --> Backend
    B1 & B2 & B3 & B4 --> ORM --> DB
```

---

## Data Flow — Create Task (Optimistic UI)

```mermaid
sequenceDiagram
    actor User
    participant UI as React UI
    participant State as Local State
    participant API as Fetch Layer
    participant BE as FastAPI

    User->>UI: Types title, clicks "Add Task"
    UI->>State: Insert temp task (id=temp_xxx)
    UI-->>User: Task appears immediately
    UI->>API: POST /tasks {title, description}
    API->>BE: HTTP POST
    BE-->>API: 201 {id:42, title, ...}
    API->>State: Replace temp task with real task
    State-->>UI: Re-render with id=42
    Note over UI: On network error → remove temp task + toast
```

---

## Non-Functional Properties

| Concern       | Approach                                                        |
|---------------|-----------------------------------------------------------------|
| Performance   | Optimistic UI ensures <16 ms perceived latency for mutations    |
| CORS          | FastAPI `CORSMiddleware` configured to allow the React origin   |
| Scalability   | Backend is stateless (SQLite → PostgreSQL for horizontal scale) |
| Accessibility | `aria-label` on interactive buttons; keyboard-navigable forms   |
| Testing       | Pure helper functions exported from `app.js` → Jest + jsdom     |
| Docs          | FastAPI auto-generates Swagger UI at `/docs`                    |
