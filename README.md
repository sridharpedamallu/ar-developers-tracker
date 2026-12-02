# AR Developers Tracker

**AR Developers Tracker** is a full-stack construction project management, financial expense tracking, material procurement, customer enquiry CRM, and document repository platform built with **Angular**, **Node.js / Express**, **TypeScript**, **Sequelize**, and **MySQL**.

---

## Architecture Overview

```text
ar-developers-tracker/
├── backend/                     # Node.js + Express + TypeScript REST API (Port 4000)
│   ├── src/
│   │   ├── common/              # Audit logging, storage abstraction, AppError, constants
│   │   ├── config/              # Environment validation & JWT/DB settings
│   │   ├── database/            # Sequelize models, migrations, and seeders
│   │   ├── middleware/          # JWT auth, RBAC guards, Multer uploads, Helmet/rate-limit
│   │   ├── modules/             # Feature domains (auth, users, projects, expenses,
│   │   │                        #   enquiries, vendors, materials, resources, analytics, system)
│   │   ├── scripts/             # End-to-end production smoke verification script
│   │   ├── app.ts               # Express app configuration & middleware pipeline
│   │   └── server.ts            # HTTP server bootstrap & graceful SIGTERM/SIGINT shutdown
│   ├── uploads/                 # Local disk storage for expense bills & project resources
│   └── ecosystem.config.cjs     # PM2 cluster configuration for production
├── frontend/                    # Angular SPA + PWA (Port 4200 in dev)
│   ├── public/                  # Web App Manifest (manifest.webmanifest) & PWA icons
│   ├── src/
│   │   ├── app/
│   │   │   ├── core/            # Auth service, HTTP interceptors, route guards, project state
│   │   │   ├── features/        # Portfolio, Dashboard, Expenses, Enquiries, Vendors,
│   │   │   │                    #   Materials, Resources, Reports, Settings, Login
│   │   │   └── shared/          # Liquid-glass UI components, modals, pipes, directives
│   │   └── environments/        # Development & production API base URLs
│   └── ngsw-config.json         # Angular Service Worker cache policy (bypasses /api/**)
└── deploy/                      # Reference Nginx reverse-proxy configuration