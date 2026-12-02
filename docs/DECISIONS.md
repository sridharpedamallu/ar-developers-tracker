# Architectural & Product Decisions — AR Developers Tracker

## ADR-001: Enquiry Status Enumerations
- **Decision:** Preserve the exact status values from `AR Tracker.html`: `New`, `Follow-up Scheduled`, `Site Visited`, `Converted`, `Closed`.
- **Rationale:** Ensures zero data loss during migration/restore from legacy browser exports and maintains existing user workflow terminology.

## ADR-002: Two-Tier Role-Based Access Control (RBAC)
- **Decision:** Implement two roles: `Admin` and `Staff`. Both roles have global read visibility across all projects. Only `Admin` can create, edit, delete, import, export, manage users, or run backup/restore operations.
- **Rationale:** Matches operational governance where site/office staff need visibility across projects without write permissions on financial or master records.

## ADR-003: Unified Material Purchases & Expenses
- **Decision:** Material purchases are stored in the `expenses` ledger under the `Material Purchase` category (`is_material_purchase = true`) with structured columns (`material_name`, `quantity`, `unit`, `unit_rate`, `is_total_overridden`).
- **Rationale:** Eliminates double-entry and prevents double-counting project spend while keeping both the Expense Register and Materials View synchronized.

## ADR-004: Global Vendor Directory with Project-Scoped Spend
- **Decision:** Vendors are stored globally across the organization so GSTIN, phone, and contact details are never duplicated across projects, while project spend is aggregated per `project_id`.
- **Rationale:** Mirrors `AR Tracker.html` behavior where suppliers serve multiple AR Developers sites simultaneously.

## ADR-005: File Storage & Upload Constraints
- **Decision:** Enforce a 25 MB maximum upload size per file on the backend. Store binary files on disk behind an abstract `StorageProvider` interface (`local` initially, ready for S3/GCS) and persist metadata in MySQL. Never expose raw server filesystem paths to clients.