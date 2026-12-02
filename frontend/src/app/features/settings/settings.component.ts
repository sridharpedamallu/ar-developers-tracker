import { Component, OnInit, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { AuthUser, UserRole } from '../../core/models/auth.models';
import { ProjectService } from '../../core/services/project.service';
import { ExpenseService } from '../../core/services/expense.service';
import { VendorService } from '../../core/services/vendor.service';
import { MaterialService } from '../../core/services/material.service';
import { RestorePreviewSummary, SystemService } from '../../core/services/system.service';
import { EXPENSE_CATEGORIES, ExpenseCategory } from '../../core/models/project.models';
import { ImportExpensesModalComponent } from '../expenses/import-expenses-modal.component';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [CommonModule, FormsModule, ImportExpensesModalComponent],
  template: `
    <div class="glass-surface rounded-glass p-6">
      <div class="mb-5">
        <h3 class="text-[16.5px] font-semibold tracking-tight text-ink">Project budgets & backup</h3>
        <p class="text-xs text-ink-muted mt-0.5">
          Configure spending limits for {{ projectService.activeProject()?.name || 'this project' }} and manage backups
        </p>
      </div>

      @if (toastMessage()) {
        <div class="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-full px-4 py-2 text-xs font-medium text-white shadow-glass-lg"
             style="background: rgba(29,29,31,.88)">
          {{ toastMessage() }}
        </div>
      }

      <!-- 6-Card Settings Grid matching AR Tracker.html -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <!-- 1. Monthly Overall Budget -->
        <div class="rounded-[20px] p-5 bg-white/60 border border-black/5">
          <h4 class="text-[15px] font-semibold text-ink mb-1">Monthly overall budget</h4>
          <p class="text-xs text-ink-muted mb-3">Set the total monthly expense limit for the active project.</p>
          <div class="flex items-center gap-2">
            <span class="font-semibold text-ink-muted">₹</span>
            <input type="number" min="0" step="0.01" [(ngModel)]="monthlyBudget"
                   [disabled]="!auth.isAdmin()" class="glass-input num" placeholder="e.g. 500000">
            @if (auth.isAdmin()) {
              <button type="button" (click)="saveOverallBudget()" class="pill-btn-primary !py-2 !px-3.5 !text-xs">Save</button>
            }
          </div>
        </div>

        <!-- 2. Category Budgets -->
        <div class="rounded-[20px] p-5 bg-white/60 border border-black/5">
          <h4 class="text-[15px] font-semibold text-ink mb-1">Category budgets</h4>
          <p class="text-xs text-ink-muted mb-3">Optional monthly limits for individual expense categories in this project.</p>
          <div class="grid gap-2">
            @for (cat of categories; track cat) {
              <div class="flex items-center gap-2">
                <label class="w-40 text-xs font-medium text-ink-soft shrink-0">{{ cat }}</label>
                <input type="number" min="0" step="0.01"
                       [ngModel]="categoryBudgets[cat] ?? null"
                       (ngModelChange)="categoryBudgets[cat] = $event"
                       [disabled]="!auth.isAdmin()"
                       class="glass-input num !py-1.5 !text-xs" placeholder="No limit">
              </div>
            }
          </div>
          @if (auth.isAdmin()) {
            <button type="button" (click)="saveCategoryBudgets()" class="pill-btn-primary !py-2 !px-3.5 !text-xs mt-3">
              Save category budgets
            </button>
          }
        </div>

        <!-- 3. Import Expenses -->
        <div class="rounded-[20px] p-5 bg-white/60 border border-black/5">
          <h4 class="text-[15px] font-semibold text-ink mb-1">Import expenses from Excel, CSV or PDF</h4>
          <p class="text-xs text-ink-muted mb-3">Bulk-import expense entries directly into the active project's register.</p>
          @if (auth.isAdmin()) {
            <button type="button" (click)="importOpen.set(true)"
                    class="pill-btn !text-apple-blue"
                    style="background: rgba(0,122,255,.11)">
              ↑ Import Excel / CSV / PDF
            </button>
          } @else {
            <span class="text-xs text-ink-muted">Admin permission required to import records.</span>
          }
        </div>

        <!-- 4. Full Data Backup -->
        <div class="rounded-[20px] p-5 bg-white/60 border border-black/5">
          <h4 class="text-[15px] font-semibold text-ink mb-1">Backup all AR Developers data</h4>
          <p class="text-xs text-ink-muted mb-3">
            Download a complete ZIP backup including all projects, budgets, enquiries, expenses, global vendors, and binary attachments/resources.
          </p>
          @if (auth.isAdmin()) {
            <button type="button" (click)="downloadBackup()" [disabled]="backingUp()" class="pill-btn-primary">
              {{ backingUp() ? 'Preparing ZIP backup…' : '↓ Download full backup (.zip)' }}
            </button>
          } @else {
            <span class="text-xs text-ink-muted">Admin permission required to download system backups.</span>
          }
        </div>

        <!-- 5. Transactional Restore -->
        <div class="rounded-[20px] p-5 bg-white/60 border border-black/5">
          <h4 class="text-[15px] font-semibold text-ink mb-1">Restore a backup</h4>
          <p class="text-xs text-ink-muted mb-3">
            Restore a previous AR Developers ZIP backup (or legacy JSON export). Validates format and runs inside a database transaction.
          </p>
          @if (auth.isAdmin()) {
            <label class="pill-btn cursor-pointer">
              <span>↑ Choose backup file (.zip / .json)</span>
              <input type="file" accept=".zip,.json,application/zip,application/json"
                     (change)="onRestoreFilePicked($event)" class="hidden">
            </label>
          } @else {
            <span class="text-xs text-ink-muted">Admin permission required to restore backups.</span>
          }
        </div>

        <!-- 6. Export Active Project CSVs -->
        <div class="rounded-[20px] p-5 bg-white/60 border border-black/5">
          <h4 class="text-[15px] font-semibold text-ink mb-1">Export active project CSVs</h4>
          <p class="text-xs text-ink-muted mb-3">Download the current project's expense register, global vendors, or material logs.</p>
          @if (auth.isAdmin()) {
            <div class="flex gap-2 flex-wrap">
              <button type="button" (click)="exportExpensesCsv()" class="pill-btn !py-1.5 !px-3 !text-xs">Expenses CSV</button>
              <button type="button" (click)="exportVendorsCsv()" class="pill-btn !py-1.5 !px-3 !text-xs">Vendors CSV</button>
              <button type="button" (click)="exportMaterialsCsv()" class="pill-btn !py-1.5 !px-3 !text-xs">Materials CSV</button>
            </div>
          } @else {
            <span class="text-xs text-ink-muted">Admin permission required to export CSV statements.</span>
          }
        </div>
      </div>

      <!-- Admin User & Role Management Section -->
      @if (auth.isAdmin()) {
        <div class="mt-6 rounded-[20px] p-5 bg-white/60 border border-black/5">
          <div class="flex items-center justify-between gap-3 flex-wrap mb-3.5">
            <div>
              <h4 class="text-[15px] font-semibold text-ink">User & role management</h4>
              <p class="text-xs text-ink-muted">Manage Admin (full access) and Staff (read-only across all projects) accounts.</p>
            </div>
          </div>

          <form (ngSubmit)="createUser()" class="grid grid-cols-1 sm:grid-cols-4 gap-2.5 mb-4">
            <input [(ngModel)]="newUserName" name="newUserName" required placeholder="Full name" class="glass-input !text-xs">
            <input [(ngModel)]="newUserEmail" name="newUserEmail" type="email" required placeholder="Email address" class="glass-input !text-xs">
            <input [(ngModel)]="newUserPassword" name="newUserPassword" type="password" required minlength="8" placeholder="Password (min 8 chars)" class="glass-input !text-xs">
            <div class="flex gap-2">
              <select [(ngModel)]="newUserRole" name="newUserRole" class="glass-input !text-xs">
                <option value="Staff">Staff (Read-only)</option>
                <option value="Admin">Admin (Full)</option>
              </select>
              <button type="submit" [disabled]="!newUserName.trim() || !newUserEmail.trim() || newUserPassword.length < 8"
                      class="pill-btn-primary !py-1.5 !px-3.5 !text-xs shrink-0">
                + Add
              </button>
            </div>
          </form>

          <div class="overflow-auto">
            <table class="w-full border-separate border-spacing-0 min-w-[540px]">
              <thead>
                <tr class="text-left text-[11px] uppercase tracking-wider text-ink-muted font-semibold">
                  <th class="p-2 border-b border-black/10">Name</th>
                  <th class="p-2 border-b border-black/10">Email</th>
                  <th class="p-2 border-b border-black/10">Role</th>
                  <th class="p-2 border-b border-black/10">Status</th>
                </tr>
              </thead>
              <tbody>
                @for (u of users(); track u.uuid) {
                  <tr class="text-xs">
                    <td class="p-2.5 border-b border-black/5 font-semibold text-ink">{{ u.name }}</td>
                    <td class="p-2.5 border-b border-black/5 text-ink-soft">{{ u.email }}</td>
                    <td class="p-2.5 border-b border-black/5">
                      <select [value]="u.role"
                              [disabled]="u.uuid === auth.user()?.uuid"
                              (change)="changeUserRole(u, $event)"
                              class="glass-input !w-auto !py-1 !px-2 !text-xs">
                        <option value="Admin">Admin</option>
                        <option value="Staff">Staff</option>
                      </select>
                    </td>
                    <td class="p-2.5 border-b border-black/5">
                      <button type="button"
                              [disabled]="u.uuid === auth.user()?.uuid"
                              (click)="toggleUserActive(u)"
                              class="px-2.5 py-0.5 rounded-full text-[11px] font-semibold"
                              [ngClass]="u.isActive ? 'bg-apple-green/15 text-apple-greenInk' : 'bg-apple-red/10 text-apple-red'">
                        {{ u.isActive ? 'Active' : 'Disabled' }}
                      </button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

      <div class="text-xs text-ink-muted mt-4">
        Currency: Indian Rupees (INR). All records and attachments are stored securely in MySQL and server storage.
      </div>

      <!-- Explicit Restore Confirmation Modal -->
      @if (restorePreview(); as preview) {
        <div class="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-900/35 backdrop-blur-md">
          <div class="w-full max-w-[460px] rounded-glass-lg p-7"
               style="background: rgba(255,255,255,.94); box-shadow: 0 30px 72px rgba(15,23,42,.18), inset 0 1px 0 #fff">
            <h3 class="text-[19px] font-semibold tracking-tight text-ink mb-2">Confirm full data restore</h3>
            <p class="text-xs text-ink-muted leading-relaxed mb-4">
              Backup exported on <b class="text-ink">{{ preview.exportedAt | date:'medium' }}</b> ({{ preview.format }}).
              Restoring will overwrite all current production records in MySQL with:
            </p>
            <div class="grid grid-cols-2 gap-2 p-3.5 rounded-[14px] bg-black/5 text-xs mb-5 num">
              <div>Projects: <b>{{ preview.projectsCount }}</b></div>
              <div>Expenses: <b>{{ preview.expensesCount }}</b></div>
              <div>Attachments: <b>{{ preview.attachmentsCount }}</b></div>
              <div>Enquiries: <b>{{ preview.enquiriesCount }}</b></div>
              <div>Global Vendors: <b>{{ preview.vendorsCount }}</b></div>
              <div>Resources: <b>{{ preview.resourcesCount }}</b></div>
            </div>
            <div class="flex justify-end gap-2">
              <button type="button" (click)="cancelRestore()" class="pill-btn">Cancel</button>
              <button type="button" (click)="confirmRestore()" [disabled]="restoring()"
                      class="pill-btn-primary !bg-none !bg-apple-red">
                {{ restoring() ? 'Restoring…' : 'Overwrite & restore' }}
              </button>
            </div>
          </div>
        </div>
      }

      <app-import-expenses-modal
        [open]="importOpen()"
        [projectUuid]="projectService.activeProjectUuid()"
        [projectName]="projectService.activeProject()?.name || ''"
        (closed)="importOpen.set(false)"
        (imported)="onImported($event)">
      </app-import-expenses-modal>
    </div>
  `
})
export class SettingsComponent implements OnInit {
  readonly auth = inject(AuthService);
  readonly projectService = inject(ProjectService);
  private readonly expenseService = inject(ExpenseService);
  private readonly vendorService = inject(VendorService);
  private readonly materialService = inject(MaterialService);
  private readonly systemService = inject(SystemService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly categories = EXPENSE_CATEGORIES;
  readonly toastMessage = signal<string | null>(null);
  readonly importOpen = signal(false);
  readonly backingUp = signal(false);
  readonly restoring = signal(false);
  readonly restorePreview = signal<RestorePreviewSummary | null>(null);
  readonly users = signal<AuthUser[]>([]);

  private pendingRestoreFile: File | null = null;

  monthlyBudget: number | null = null;
  categoryBudgets: Partial<Record<ExpenseCategory, number | null>> = {};

  newUserName = '';
  newUserEmail = '';
  newUserPassword = '';
  newUserRole: UserRole = 'Staff';

  constructor() {
    effect(() => {
      const p = this.projectService.activeProject();
      if (p) {
        this.monthlyBudget = p.monthlyBudget || null;
        this.categoryBudgets = { ...p.categoryBudgets };
      }
    });
  }

  ngOnInit(): void {
    this.route.parent?.paramMap.subscribe((params) => {
      const uuid = params.get('projectId') || '';
      if (uuid) this.projectService.setActiveProjectUuid(uuid);
    });
    if (this.projectService.projects().length === 0) {
      this.projectService.loadPortfolio().subscribe();
    }
    if (this.auth.isAdmin()) {
      this.loadUsers();
    }
  }

  loadUsers(): void {
    this.systemService.listUsers().subscribe({
      next: (list) => this.users.set(list)
    });
  }

  createUser(): void {
    this.systemService
      .createUser({
        name: this.newUserName.trim(),
        email: this.newUserEmail.trim(),
        password: this.newUserPassword,
        role: this.newUserRole
      })
      .subscribe({
        next: () => {
          this.newUserName = '';
          this.newUserEmail = '';
          this.newUserPassword = '';
          this.loadUsers();
          this.notify('User account created');
        },
        error: (err) => this.notify(err?.error?.error?.message || 'Could not create user')
      });
  }

  changeUserRole(u: AuthUser, ev: Event): void {
    const nextRole = (ev.target as HTMLSelectElement).value as UserRole;
    this.systemService.updateUser(u.uuid, { role: nextRole }).subscribe({
      next: () => {
        this.loadUsers();
        this.notify(`Updated ${u.name} to ${nextRole}`);
      }
    });
  }

  toggleUserActive(u: AuthUser): void {
    this.systemService.updateUser(u.uuid, { isActive: !u.isActive }).subscribe({
      next: () => {
        this.loadUsers();
        this.notify(`${u.name} ${!u.isActive ? 'activated' : 'disabled'}`);
      }
    });
  }

  saveOverallBudget(): void {
    const uuid = this.projectService.activeProjectUuid();
    if (!uuid) return;
    this.projectService.updateBudgets(uuid, { monthlyBudget: Number(this.monthlyBudget || 0) }).subscribe({
      next: () => this.notify('Monthly budget updated'),
      error: (err) => this.notify(err?.error?.error?.message || 'Failed to save budget')
    });
  }

  saveCategoryBudgets(): void {
    const uuid = this.projectService.activeProjectUuid();
    if (!uuid) return;
    const cleaned: Partial<Record<ExpenseCategory, number>> = {};
    for (const cat of this.categories) {
      const val = Number(this.categoryBudgets[cat] || 0);
      cleaned[cat] = val > 0 ? val : 0;
    }
    this.projectService.updateBudgets(uuid, { categoryBudgets: cleaned }).subscribe({
      next: () => this.notify('Category budgets updated'),
      error: (err) => this.notify(err?.error?.error?.message || 'Failed to save category budgets')
    });
  }

  downloadBackup(): void {
    this.backingUp.set(true);
    this.systemService.downloadFullBackup().subscribe({
      next: (blob) => {
        this.backingUp.set(false);
        const dateStr = new Date().toISOString().slice(0, 10);
        this.triggerDownload(blob, `AR-Developers-backup-${dateStr}.zip`);
        this.notify('Full ZIP backup downloaded');
      },
      error: () => {
        this.backingUp.set(false);
        this.notify('Backup failed');
      }
    });
  }

  onRestoreFilePicked(ev: Event): void {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    input.value = '';

    this.systemService.previewRestore(file).subscribe({
      next: (summary) => {
        this.pendingRestoreFile = file;
        this.restorePreview.set(summary);
      },
      error: (err) => this.notify(err?.error?.error?.message || 'Invalid backup file')
    });
  }

  cancelRestore(): void {
    this.pendingRestoreFile = null;
    this.restorePreview.set(null);
  }

  confirmRestore(): void {
    if (!this.pendingRestoreFile) return;
    this.restoring.set(true);
    this.systemService.commitRestore(this.pendingRestoreFile).subscribe({
      next: () => {
        this.restoring.set(false);
        this.cancelRestore();
        this.projectService.loadPortfolio().subscribe(() => {
          void this.router.navigate(['/portfolio']);
        });
      },
      error: (err) => {
        this.restoring.set(false);
        this.notify(err?.error?.error?.message || 'Restore failed — database rolled back safely');
      }
    });
  }

  exportExpensesCsv(): void {
    const uuid = this.projectService.activeProjectUuid();
    if (!uuid) return;
    this.expenseService.exportCsv(uuid).subscribe({
      next: (blob) => this.triggerDownload(blob, 'AR-Developers-expenses.csv')
    });
  }

  exportVendorsCsv(): void {
    this.vendorService.exportCsv().subscribe({
      next: (blob) => this.triggerDownload(blob, 'AR-Developers-vendors.csv')
    });
  }

  exportMaterialsCsv(): void {
    const uuid = this.projectService.activeProjectUuid();
    if (!uuid) return;
    this.materialService.exportCsv(uuid).subscribe({
      next: (blob) => this.triggerDownload(blob, 'AR-Developers-materials.csv')
    });
  }

  onImported(count: number): void {
    this.importOpen.set(false);
    this.notify(`Imported ${count} expense records`);
  }

  private triggerDownload(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  private notify(msg: string): void {
    this.toastMessage.set(msg);
    setTimeout(() => this.toastMessage.set(null), 3000);
  }
}