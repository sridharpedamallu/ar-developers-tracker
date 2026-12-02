# REST API Specification (`/api/v1`)

## Response Envelope
- Success: `{ "success": true, "data": ..., "meta": { ... } }`
- Error: `{ "success": false, "error": { "code": "ERROR_CODE", "message": "Human readable message", "details": [] } }`

## Phase 1 Endpoints
- `GET /api/v1/health` — Database & service health probe
- `POST /api/v1/auth/login` — Rate-limited login returning access token + HttpOnly refresh cookie
- `POST /api/v1/auth/refresh` — Rotates refresh token and issues new access token
- `POST /api/v1/auth/logout` — Revokes refresh token and clears cookie
- `GET /api/v1/auth/me` — Returns authenticated user profile and role permissions
- `GET /api/v1/users` — List users *(Admin only)*
- `POST /api/v1/users` — Create user *(Admin only)*
- `PATCH /api/v1/users/:uuid` — Update user role/status/password *(Admin only)*
- `GET /api/docs` — OpenAPI 3.0 Swagger UI