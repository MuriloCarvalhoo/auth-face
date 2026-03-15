# Workspace

## Overview

Facial biometric authentication system (passwordless). Users register and login using their face via webcam with EAR-based liveness detection (blink to confirm).

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **Face service**: Python 3.11 + Flask + DeepFace (Facenet512) + OpenCV

## Structure

```text
artifacts-monorepo/
├── artifacts/
│   ├── api-server/         # Express API server (Node.js)
│   ├── face-service/       # Python Flask face embedding service (DeepFace)
│   └── facial-auth/        # React + Vite frontend (biometric auth UI)
├── lib/                    # Shared libraries
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   └── db/                 # Drizzle ORM schema + DB connection
├── scripts/                # Utility scripts
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── tsconfig.json
└── package.json
```

## Services & Workflows

| Workflow | Command | Port |
|---|---|---|
| `artifacts/facial-auth: web` | `pnpm --filter @workspace/facial-auth run dev` | 22789 |
| `artifacts/api-server: API Server` | `pnpm --filter @workspace/api-server run dev` | 8080 |
| `Face Embedding Service` | `python3 artifacts/face-service/main.py` | 5001 |

## Routes

- `GET /` → facial-auth frontend
- `GET/POST /api/*` → api-server Express routes
  - `POST /api/auth/register` — Register with face image (base64)
  - `POST /api/auth/login` — Login with face image
  - `POST /api/auth/magic-link` — Request magic link (fallback)
  - `GET /api/auth/magic-link/verify?token=...` — Verify magic link
  - `GET /api/auth/me` — Get current user (requires JWT)
- `http://localhost:5001/*` → Python face embedding microservice (internal only)

## Authentication Flow

1. Frontend captures webcam video via MediaPipe (FaceLandmarker)
2. EAR (Eye Aspect Ratio) computed per frame — blink detected when EAR < 0.2
3. On blink: canvas frame captured as base64 JPEG → sent to `/api/auth/register` or `/api/auth/login`
4. API server forwards image to face-service on port 5001
5. Face service extracts Facenet512 embedding via DeepFace
6. For register: compares against all stored embeddings (cosine similarity ≥ 0.70 = duplicate → 409)
7. For login: finds closest match (similarity ≥ 0.70 = success → JWT)
8. JWT stored in localStorage; used for `/api/auth/me`

## Database Schema

- `users` — id (uuid), name, email (unique, nullable), face_embedding (text/JSON vector), created_at, updated_at
- `magic_links` — id, user_id (FK), token (unique), expires_at, used_at, created_at

## Privacy

- Face images are NEVER stored — only the 512-dimension Facenet embedding vector
- Embeddings stored as JSON text in PostgreSQL (pgvector extension enabled for future use)
- Images discarded from memory immediately after embedding extraction

## TypeScript & Composite Projects

Every package extends `tsconfig.base.json` which sets `composite: true`. The root `tsconfig.json` lists all packages as project references.

- **Always typecheck from the root** — run `pnpm run typecheck`
- Run codegen: `pnpm --filter @workspace/api-spec run codegen`
- Push DB schema: `pnpm --filter @workspace/db run push`
