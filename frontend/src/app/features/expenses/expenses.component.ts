import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { LucidePlus, LucideUpload, LucideDownload } from '@lucide/angular';
import { AuthService } from '../../core/auth/auth.service';
import { ProjectService } from '../../core/services/project.service';
import { ExpenseService } from '../../core/services/expense.service';
import { EXPENSE_CATEGORIES } from '../../core/models/project.models';
import { Expense, PAYMENT_MODES, PAYMENT_STATUSES } from '../../core/models/expense.models';
import { InrPipe } from '../../shared/pipes/inr.pipe';
import { ExpenseModalComponent } from './expense-modal.component';
import { ImportExpensesModalComponent } from './import-expenses-modal.component';

@Component({
  selector: 'app-expenses',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    LucidePlus,
    LucideUpload,
    LucideDownload,
    InrPipe,
    ExpenseModalComponent,
    ImportExpensesModalComponent
  ],
  template: `
    <div class="glass-surface rounded-glass p-6">
      <!-- Toolbar & Filters -->
      <div class="flex items-center justify-between gap-3.5 flex-wrap mb-4">
        <div>
          <h3 class="text-[16.5px] font-semibold tracking-tight text-ink">Expense register</h3>
          <div class="text-xs text-ink-muted mt-0.5">
            Complete record of bills, material purchases and payments for {{ projectService.activeProject()?.name || 'project' }}
          </div>
        </div>

        <div class="flex items-center gap-2 flex-wrap">
          <input [(ngModel)]="search" (input)="reload()" placeholder="Search purpose, vendor or remarks…"
                 class="glass-input !w-auto min-w-[205px]">

          <select [(ngModel)]="categoryFilter" (change)="reload()" class="glass-input !w-auto">
            <option value="">All categories</option>
            @for (cat of categories; track cat) {
              <option [value]="cat">{{ cat }}</option>
            }
          </select>

          <select [(ngModel)]="monthFilter" (change)="reload()" class="glass-input !w-auto">
            <option value="">All dates</option>
            @for (m of availableMonths(); track m) {
              <option [value]="m">{{ formatMonthLabel(m) }}</option>
            }
          </select>

          <select [(ngModel)]="modeFilter" (change)="reload()" class="glass-input !w-auto">
            <option value="">All modes</option>
            @for (mode of paymentModes; track mode) {
              <option [value]="mode">{{ mode }}</option>
            }
          </select>

          <select [(ngModel)]="statusFilter" (change)="reload()" class="glass-input !w-auto">
            <option value="">All statuses</option>
            @for (st of paymentStatuses; track st) {
              <option [value]="st">{{ st }}</option>
            }
          </select>

          <select [(ngModel)]="sort" (change)="reload()" class="glass-input !w-auto">
            <option value="newest">Date: newest first</option>
            <option value="oldest">Date: oldest first</option>
            <option value="highest">Amount: high to low</option>
            <option value="lowest">Amount: low to high</option>
          </select>

          <button type="button" (click)="resetFilters()" class="pill-btn !py-1.5 !px-3 !text-xs">Reset</button>

          @if (auth.isAdmin()) {
            <button type="button" (click)="importOpen.set(true)"
                    class="pill-btn !py-1.5 !px-3 !text-xs !text-apple-blue"
                    style="background: rgba(0,122,255,.11)">
              <svg lucideUpload class="w-3.5 h-3.5"></svg>
              <span>Import Excel / PDF</span>
            </button>
            <button type="button" (click)="exportCsv()" class="pill-btn !py-1.5 !px-3 !text-xs">
              <svg lucideDownload class="w-3.5 h-3.5"></svg>
              <span>CSV</span>
            </button>
            <button type="button" (click)="openAddModal()" class="pill-btn-primary !py-1.5 !px-3.5 !text-xs">
              <svg lucidePlus class="w-3.5 h-3.5"></svg>
              <span>Add expense</span>
            </button>
          }
        </div>
      </div>

      @if (toastMessage()) {
        <div class="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-full px-4 py-2 text-xs font-medium text-white shadow-glass-lg"
             style="background: rgba(29,29,31,.88)">
          {{ toastMessage() }}
        </div>
      }

      <!-- Register Table -->
      <div class="overflow-auto">
        <table class="w-full border-separate border-spacing-0 min-w-[840px]">
          <thead>
            <tr class="text-left text-[11px] uppercase tracking-wider text-ink-muted font-semibold">
              <th class="p-2.5 border-b border-black/10">Sno</th>
              <th class="p-2.5 border-b border-black/10">Date</th>
              <th class="p-2.5 border-b border-black/10">Category</th>
              <th class="p-2.5 border-b border-black/10">Purpose</th>
              <th class="p-2.5 border-b border-black/10">Amount</th>
              <th class="p-2.5 border-b border-black/10">Mode</th>
              <th class="p-2.5 border-b border-black/10">Remarks</th>
              <th class="p-2.5 border-b border-black/10">Attachments</th>
              @if (auth.isAdmin()) {
                <th class="p-2.5 border-b border-black/10">Actions</th>
              }
            </tr>
          </thead>
          <tbody>
            @if (loading()) {
              <tr><td colspan="9" class="p-8 text-center text-sm text-ink-muted">Loading expenses…</td></tr>
            } @else {
              @for (e of expenses(); track e.uuid; let i = $index) {
                <tr class="hover:bg-white/60 transition text-[13px]">
                  <td class="p-3 border-b border-black/5 num">{{ i + 1 }}</td>
                  <td class="p-3 border-b border-black/5 num whitespace-nowrap">{{ e.expenseDate }}</td>
                  <td class="p-3 border-b border-black/5">
                    <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11.5px] font-medium bg-black/5 text-ink-soft whitespace-nowrap">
                      {{ e.category }}
                    </span>
                  </td>
                  <td class="p-3 border-b border-black/5">
                    <b class="font-semibold text-ink">{{ e.purpose }}</b>
                    @if (e.quantity && e.unit) {
                      <div class="text-xs text-apple-blue num">
                        {{ e.quantity }} {{ e.unit }} × {{ e.unitRate | inr }}
                      </div>
                    }
                    @if (e.vendorName) {
                      <div class="text-xs text-ink-muted">{{ e.vendorName }}</div>
                    }
                  </td>
                  <td class="p-3 border-b border-black/5 font-semibold num whitespace-nowrap">
                    {{ e.amount | inr }}
                    @if (e.paymentStatus === 'Pending') {
                      <div class="mt-1">
                        <span class="px-2 py-0.5 rounded-full text-[11px] font-medium text-apple-orangeInk"
                              style="background: rgba(255,149,0,.13)">
                          Pending
                        </span>
                      </div>
                    }
                  </td>
                  <td class="p-3 border-b border-black/5 whitespace-nowrap">{{ e.paymentMode }}</td>
                  <td class="p-3 border-b border-black/5 text-ink-soft">{{ e.remarks || '—' }}</td>
                  <td class="p-3 border-b border-black/5">
                    @if (e.attachments.length === 0) {
                      <span class="text-xs text-ink-muted">—</span>
                    } @else {
                      <div class="flex flex-wrap gap-1">
                        @for (att of e.attachments; track att.uuid) {
                          <button type="button" (click)="openBill(att.uuid, att.originalName)"
                                  class="rounded-full px-2.5 py-1 text-[11.5px] font-medium text-apple-blue hover:bg-apple-blue hover:text-white transition"
                                  style="background: rgba(0,122,255,.11)">
                            ↗ {{ att.originalName.length > 15 ? att.originalName.slice(0, 12) + '…' : att.originalName }}
                          </button>
                        }
                      </div>
                    }
                  </td>
                  @if (auth.isAdmin()) {
                    <td class="p-3 border-b border-black/5 whitespace-nowrap">
                      <div class="flex items-center gap-1.5">
                        <button type="button" (click)="openEditModal(e)"
                                class="rounded-full px-2.5 py-1 text-[11.5px] font-medium text-apple-blue hover:bg-apple-blue hover:text-white transition"
                                style="background: rgba(0,122,255,.11)">
                          Edit
                        </button>
                        <button type="button" (click)="deleteExpense(e)"
                                class="rounded-full px-2.5 py-1 text-[11.5px] font-medium text-apple-red hover:bg-apple-red hover:text-white transition"
                                style="background: rgba(255,59,48,.11)">
                          Delete
                        </button>
                      </div>
                    </td>
                  }
                </tr>
              } @empty {
                <tr>
                  <td colspan="9" class="p-8 text-center text-[13.5px] text-ink-muted">
                    No matching expense records for {{ projectService.activeProject()?.name || 'this project' }}.
                  </td>
                </tr>
              }
            }
          </tbody>
        </table>
      </div>

      <div class="text-xs text-ink-muted mt-3 num">
        Showing {{ summary().count }} entries · Total {{ summary().totalAmount | inr }} · {{ summary().projectTotalCount }} records in project
      </div>

      <app-expense-modal
        [open]="modalOpen()"
        [projectName]="projectService.activeProject()?.name || ''"
        [expense]="editingExpense()"
        (closed)="modalOpen.set(false)"
        (saved)="saveExpense($event)"
        (removeExistingAttachment)="removeAttachment($event)">
      </app-expense-modal>

      <app-import-expenses-modal
        [open]="importOpen()"
        [projectUuid]="projectUuid"
        [projectName]="projectService.activeProject()?.name || ''"
        (closed)="importOpen.set(false)"
        (imported)="onImported($event)">
      </app-import-expenses-modal>
    </div>
  `
})
export class ExpensesComponent implements OnInit {
  readonly auth = inject(AuthService);
  readonly projectService = inject(ProjectService);
  private readonly expenseService = inject(ExpenseService);
  private readonly route = inject(ActivatedRoute);

  readonly categories = EXPENSE_CATEGORIES;
  readonly paymentModes = PAYMENT_MODES;
  readonly paymentStatuses = PAYMENT_STATUSES;

  readonly expenses = signal<Expense[]>([]);
  readonly availableMonths = signal<string[]>([]);
  readonly summary = signal({ count: 0, totalAmount: 0, projectTotalCount: 0 });
  readonly loading = signal(false);
  readonly modalOpen = signal(false);
  readonly importOpen = signal(false);
  readonly editingExpense = signal<Expense | null>(null);
  readonly toastMessage = signal<string | null>(null);

  projectUuid = '';
  search = '';
  categoryFilter = '';
  monthFilter = '';
  modeFilter = '';
  statusFilter = '';
  sort = 'newest';

  ngOnInit(): void {
    this.route.parent?.paramMap.subscribe((params) => {
      this.projectUuid = params.get('projectId') || '';
      if (this.projectUuid) {
        this.projectService.setActiveProjectUuid(this.projectUuid);
        this.reload();
      }
    });
  }

  reload(): void {
    if (!this.projectUuid) return;
    this.loading.set(true);
    this.expenseService
      .list(this.projectUuid, {
        search: this.search,
        category: this.categoryFilter,
        month: this.monthFilter,
        paymentMode: this.modeFilter,
        paymentStatus: this.statusFilter,
        sort: this.sort
      })
      .subscribe({
        next: (res) => {
          this.expenses.set(res.expenses);
          this.summary.set(res.summary);
          this.availableMonths.set(res.availableMonths);
          this.loading.set(false);
        },
        error: () => this.loading.set(false)
      });
  }

  resetFilters(): void {
    this.search = '';
    this.categoryFilter = '';
    this.monthFilter = '';
    this.modeFilter = '';
    this.statusFilter = '';
    this.sort = 'newest';
    this.reload();
  }

  formatMonthLabel(ym: string): string {
    return new Date(`${ym}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  }

  openAddModal(): void {
    this.editingExpense.set(null);
    this.modalOpen.set(true);
  }

  openEditModal(e: Expense): void {
    this.editingExpense.set(e);
    this.modalOpen.set(true);
  }

  saveExpense(fd: FormData): void {
    const existing = this.editingExpense();
    const req$ = existing
      ? this.expenseService.update(this.projectUuid, existing.uuid, fd)
      : this.expenseService.create(this.projectUuid, fd);

    req$.subscribe({
      next: () => {
        this.modalOpen.set(false);
        this.reload();
        this.showToast(existing ? 'Expense updated' : 'Expense saved');
      },
      error: (err) => this.showToast(err?.error?.error?.message || 'Failed to save expense')
    });
  }

  removeAttachment(attachmentUuid: string): void {
    this.expenseService.deleteAttachment(this.projectUuid, attachmentUuid).subscribe({
      next: () => {
        const current = this.editingExpense();
        if (current) {
          this.editingExpense.set({
            ...current,
            attachments: current.attachments.filter((a) => a.uuid !== attachmentUuid)
          });
        }
        this.reload();
        this.showToast('Attachment removed');
      }
    });
  }

  deleteExpense(e: Expense): void {
    if (!window.confirm(`Delete expense "${e.purpose}"?`)) return;
    this.expenseService.delete(this.projectUuid, e.uuid).subscribe({
      next: () => {
        this.reload();
        this.showToast('Expense deleted');
      },
      error: (err) => this.showToast(err?.error?.error?.message || 'Failed to delete expense')
    });
  }

  openBill(attachmentUuid: string, fileName: string): void {
    this.expenseService.downloadAttachment(this.projectUuid, attachmentUuid, true).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const w = window.open(url, '_blank');
        if (!w) {
          const a = document.createElement('a');
          a.href = url;
          a.download = fileName;
          a.click();
        }
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      },
      error: () => this.showToast('Unable to open attachment')
    });
  }

  exportCsv(): void {
    this.expenseService
      .exportCsv(this.projectUuid, {
        search: this.search,
        category: this.categoryFilter,
        month: this.monthFilter,
        paymentMode: this.modeFilter,
        paymentStatus: this.statusFilter,
        sort: this.sort
      })
      .subscribe({
        next: (blob) => {
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          const slug = (this.projectService.activeProject()?.name || 'Project').replace(/\W+/g, '-');
          a.download = `AR-Developers-${slug}-expenses.csv`;
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 2000);
        }
      });
  }

  onImported(count: number): void {
    this.importOpen.set(false);
    this.reload();
    this.showToast(`Imported ${count} expense records`);
  }

  private showToast(msg: string): void {
    this.toastMessage.set(msg);
    setTimeout(() => this.toastMessage.set(null), 2800);
  }
}