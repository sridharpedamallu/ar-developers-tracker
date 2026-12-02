// frontend/src/app/app.routes.ts
import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/guards/auth.guard';
import { LoginComponent } from './features/auth/login.component';
import { AppShellComponent } from './layout/app-shell.component';
import { ModuleScaffoldComponent } from './shared/components/module-scaffold.component';
import { ExpensesComponent } from './features/expenses/expenses.component';
import { EnquiriesComponent } from './features/enquiries/enquiries.component';
import { PortfolioComponent } from './features/portfolio/portfolio.component';
import { SettingsComponent } from './features/settings/settings.component';
import { VendorsComponent } from './features/vendors/vendors.component';
import { MaterialsComponent } from './features/materials/materials.component';
import { ResourcesComponent } from './features/resources/resources.component';
import { DashboardComponent } from './features/dashboard/dashboard.component';
import { ReportsComponent } from './features/reports/reports.component';

export const routes: Routes = [
  { path: 'login', component: LoginComponent, canActivate: [guestGuard] },
  {
    path: '',
    component: AppShellComponent,
    canActivate: [authGuard],
    children: [
      { path: '', redirectTo: 'portfolio', pathMatch: 'full' },
      {
        path: 'portfolio',
        component: PortfolioComponent,
        data: {
          title: 'AR Developers tracker — Portfolio Home',
          phaseLabel: 'Scheduled for Phase 2',
          description: 'Ongoing & Upcoming projects, Recent Enquiries glimpse, and Completed projects portfolio hub.'
        }
      },
      {
        path: 'projects/:projectId',
        children: [
          { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
          { path: 'dashboard', component: DashboardComponent, data: { title: 'Dashboard', phaseLabel: 'Scheduled for Phase 8', description: 'Project financial KPIs, monthly spend trend, category breakdown, and budget health.' } },
          { path: 'expenses', component: ExpensesComponent, data: { title: 'Expenses', phaseLabel: 'Scheduled for Phase 3', description: 'Expense register, bill attachments, CSV export, and Excel/CSV/PDF bulk import.' } },
          { path: 'enquiries', component: EnquiriesComponent, data: { title: 'Enquiries & Reminders', phaseLabel: 'Scheduled for Phase 4', description: 'Client enquiries, callback reminders, snooze, and follow-up history.' } },
          { path: 'reports', component: ReportsComponent, data: { title: 'Reports & Analysis', phaseLabel: 'Scheduled for Phase 8', description: 'Monthly & category statements, comparison charts, and CSV exports.' } },
          { path: 'vendors', component: VendorsComponent, data: { title: 'Vendor Directory', phaseLabel: 'Scheduled for Phase 5', description: 'Global vendor directory with automatic project-scoped spend aggregation.' } },
          { path: 'materials', component: MaterialsComponent, data: { title: 'Material Cost Register', phaseLabel: 'Scheduled for Phase 6', description: 'Material Purchase expenses view with quantity, unit rate, and supplier summaries.' } },
          { path: 'resources', component: ResourcesComponent, data: { title: 'Resources & Documents', phaseLabel: 'Scheduled for Phase 7', description: 'House plans, structural drawings, approvals, and site document repository.' } },
          { path: 'settings', component: SettingsComponent, data: { title: 'Settings & Backup', phaseLabel: 'Scheduled for Phase 9', description: 'Project budgets, user administration, full ZIP backup, and transactional restore.' } },
        ]
      }
    ]
  },
  { path: '**', redirectTo: 'portfolio' }
];