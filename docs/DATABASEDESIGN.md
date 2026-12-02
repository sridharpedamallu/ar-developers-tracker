# Database Design — MySQL 8.0 + Sequelize

## Conventions
- Internal PKs: `BIGINT UNSIGNED AUTO_INCREMENT` (`id`)
- Public IDs: `CHAR(36)` UUID (`uuid`)
- Monetary columns: `DECIMAL(14, 2)`
- Quantities: `DECIMAL(12, 3)`
- Soft deletion (`deleted_at`) on business entities (`projects`, `expenses`, `enquiries`, `vendors`, `resources`).

## Phase 1 Tables
- `roles` (`id`, `name` UNIQUE: `'Admin' | 'Staff'`, `description`, timestamps)
- `users` (`id`, `uuid` UNIQUE, `name`, `email` UNIQUE, `password_hash`, `role_id` FK, `is_active`, `last_login_at`, timestamps)
- `refresh_tokens` (`id`, `user_id` FK, `token_hash` UNIQUE, `expires_at`, `revoked_at`, `user_agent`, `ip_address`, timestamps)
- `audit_logs` (`id`, `user_id` FK nullable, `project_id` nullable, `entity_type`, `entity_id`, `action`, `before_json`, `after_json`, `ip_address`, `created_at`)

## Upcoming Phase 2–7 Tables
`projects`, `project_budgets`, `vendors`, `expenses` (unified with material purchase columns), `expense_attachments`, `enquiries`, `enquiry_follow_ups`, `resources`.