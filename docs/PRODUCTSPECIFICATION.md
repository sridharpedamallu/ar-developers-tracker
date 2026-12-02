# Product Specification — AR Developers Tracker

## 1. Overview
Production construction project portfolio, expense tracking, client enquiry follow-up, vendor directory, material purchase, and document repository web application for **AR Developers**.

## 2. Visual Identity (Apple Liquid-Glass Reference)
- Radial mesh light backdrop (`#f4f7fc` to `#eaeff8` with soft blue, lavender, and peach ambient gradients).
- Translucent glass surfaces (`rgba(255,255,255,0.68)`, `backdrop-filter: blur(36px) saturate(190%)`, specular inner top border).
- Primary interaction color: `#007AFF`; semantic status colors: Green (`#34C759`), Orange (`#FF9500`), Red (`#FF3B30`).
- Tabular numeric alignment (`tabular-nums`) and Indian Rupee (`₹`, `en-IN`, Lakh/Crore) formatting.

## 3. Modules
1. **Portfolio Home (`home-mode`):** Finance-free overview separating *Ongoing & Upcoming Projects* from *Completed Projects*, global due follow-up alert banner, and cross-project *Recent Enquiries* glimpse.
2. **Project Management:** Project CRUD, inline lifecycle status switching (`Upcoming`, `In Progress`, `Completed`), workspace switcher, and monthly overall + category budgets.
3. **Project Dashboard:** 4 KPI cards, 6/12-month spend bar chart, category donut breakdown, budget health progress bars, and recent transactions.
4. **Expenses & Material Purchases:** Unified ledger supporting CRUD, multi-file bill attachments (up to 25 MB), search/filter/sort, CSV export, and Excel/CSV/PDF bulk import.
5. **Enquiries & Follow-ups:** Lead tracking, scheduled callback reminders, due/overdue detection, `+1d` snooze, `Mark Contacted`, and immutable follow-up history.
6. **Reports:** Monthly and category-wise analytics, comparison charts, reconciled transaction tables, and CSV downloads.
7. **Vendors:** Global supplier/contractor directory with per-project and overall spend totals.
8. **Materials:** Filtered view of `Material Purchase` expenses with quantity, unit, rate, total calculation/override, and supplier summaries.
9. **Resources & Documents:** Project repository for house plans, structural drawings, approvals, contracts, and site photos with preview and authorized download.
10. **Settings & Backup:** Monthly/category budget configuration, user management (Admin), full ZIP backup (JSON + attachments), and transactional restore.