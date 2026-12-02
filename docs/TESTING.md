# Testing Strategy & Verification Matrix

## Backend Verification (Vitest / Supertest)
- Password hashing & verification (`bcryptjs`).
- Auth flow: login success, invalid credentials (`401`), rate limiting (`429`), token refresh rotation, logout revocation.
- RBAC enforcement: `Staff` user receives `403 Forbidden` on `POST /api/v1/users` and mutating endpoints.
- Audit log creation on login and user management mutations.

## Frontend Verification (Jasmine / Karma / Angular TestBed)
- `AuthService` signal state transitions (`login`, `logout`, `isAdmin`).
- `authGuard` redirects unauthenticated users to `/login`.
- Responsive shell toggles cleanly between `home-mode` (`/portfolio`) and `workspace-mode` (`/projects/:projectId/*`).