# System Architecture — AR Developers Tracker

## Monorepo Layout
- `/backend`: Node.js + Express + TypeScript REST API, Sequelize ORM (MySQL), JWT Auth, Multer/Storage abstraction, Swagger docs.
- `/frontend`: Angular standalone components, TypeScript strict mode, Tailwind CSS, Lucide icons, Signal-based state stores.
- `/docs`: Product, architecture, database, API, decisions, testing, and progress logs.

## Request Lifecycle & Security
1. Client sends `Authorization: Bearer <access_token>` (15m TTL) + `HttpOnly` refresh cookie (`7d` TTL).
2. `authenticate` middleware verifies JWT and loads active user + role.
3. `requireAdmin` middleware guards all mutating, import, export, backup, restore, and user management endpoints.
4. Controllers validate payloads via Zod schemas, delegate business logic and Sequelize transactions to Services, and record mutations in `audit_logs`.