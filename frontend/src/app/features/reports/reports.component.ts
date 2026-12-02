import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { LucideDownload } from '@lucide/angular';
import { AuthService } from '../../core/auth/auth.service';
import { ProjectService } from '../../core/services/project.service';
import { AnalyticsService, ProjectComparisonRow, ReportsPayload } from '../../core/services/analytics.service';
import { EXPENSE_CATEGORIES } from '../../core/models/project.models';
import { InrPipe } from '../../shared/pipes/inr.pipe';

@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [CommonModule, FormsModule, LucideDownload, InrPipe],
  template: `
    <div class="space-y-5">
      <div class="glass-surface rounded-glass p-6">
        <!-- Toolbar -->
        <div class="flex items-center justify-between gap-3.5 flex-wrap mb-4">
          <div>
            <h3 class="text-[16.5px] font-semibold tracking-tight text-ink">Reports & analysis</h3>
            <div class="text-xs text-ink-muted mt-0.5">
              Download month-wise, date-range, or category-wise statements for {{ projectService.activeProject()?.name || 'project' }}
            </div>
          </div>

          <div class="flex items-center gap-2 flex-wrap">
            <select [(ngModel)]="selectedMonth" (change)="clearDateRangeAndReload()" class="glass-input !w-auto">
              @for (m of availableMonths(); track m) {
                <option [value]="m">{{ formatMonthLabel(m) }}</option>
              }
            </select>

            <select [(ngModel)]="selectedCategory" (change)="reload()" class="glass-input !w-auto">
              <option value="">All categories</option>
              @for (cat of categories; track cat) {
                <option [value]="cat">{{ cat }}</option>
              }
            </select>

            <input type="date" [(ngModel)]="fromDate" (change)="reload()" title="From date" class="glass-input !w-auto num">
            <input type="date" [(ngModel)]="toDate" (change)="reload()" title="To date" class="glass-input !w-auto num">

            @if (fromDate || toDate || selectedCategory) {
              <button type="button" (click)="resetFilters()" class="pill-btn !py-1.5 !px-3 !text-xs">Reset</button>
            }

            @if (auth.isAdmin()) {
              <button type="button" (click)="downloadMonthly()" class="pill-btn-primary !py-1.5 !px-3.5 !text-xs">
                <svg lucideDownload class="w-3.5 h-3.5"></svg>
                <span>Monthly CSV</span>
              </button>
              <button type="button" (click)="downloadCategory()" class="pill-btn !py-1.5 !px-3 !text-xs">
                <svg lucideDownload class="w-3.5 h-3.5"></svg>
                <span>Category CSV</span>
              </button>
            }
          </div>
        </div>

        @if (report(); as r) {
          <!-- 4 Report Stats -->
          <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 my-4">
            <div class="rounded-[15px] p-3.5 bg-white/60 border border-black/5">
              <small class="block text-[11.5px] font-medium text-ink-muted">Total expenses</small>
              <b class="text-lg font-semibold text-ink num">{{ r.stats.totalExpenses | inr }}</b>
            </div>
            <div class="rounded-[15px] p-3.5 bg-white/60 border border-black/5">
              <small class="block text-[11.5px] font-medium text-ink-muted">Entries count</small>
              <b class="text-lg font-semibold text-ink num">{{ r.stats.entriesCount }}</b>
            </div>
            <div class="rounded-[15px] p-3.5 bg-white/60 border border-black/5">
              <small class="block text-[11.5px] font-medium text-ink-muted">Categories used</small>
              <b class="text-lg font-semibold text-ink num">{{ r.stats.categoriesUsed }}</b>
            </div>
            <div class="rounded-[15px] p-3.5 bg-white/60 border border-black/5">
              <small class="block text-[11.5px] font-medium text-ink-muted">Average transaction</small>
              <b class="text-lg font-semibold text-ink num">{{ r.stats.averageTransaction | inr }}</b>
            </div>
          </div>

          <!-- Split: Category Summary Table + Horizontal Comparison Chart -->
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-5 mt-4">
            <div>
              <h4 class="text-[15.5px] font-semibold text-ink mb-3">Category-wise summary</h4>
              <div class="overflow-auto">
                <table class="w-full border-separate border-spacing-0 min-w-[340px]">
                  <thead>
                    <tr class="text-left text-[11px] uppercase tracking-wider text-ink-muted font-semibold">
                      <th class="p-2.5 border-b border-black/10">Category</th>
                      <th class="p-2.5 border-b border-black/10">Entries</th>
                      <th class="p-2.5 border-b border-black/10">Total</th>
                      <th class="p-2.5 border-b border-black/10">Share</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (row of r.categorySummary; track row.category) {
                      <tr class="text-[13px]">
                        <td class="p-2.5 border-b border-black/5">
                          <span class="inline-block w-2 h-2 rounded-full mr-2" [style.background]="row.color"></span>
                          <b class="font-semibold">{{ row.category }}</b>
                        </td>
                        <td class="p-2.5 border-b border-black/5 num">{{ row.entries }}</td>
                        <td class="p-2.5 border-b border-black/5 font-semibold num">{{ row.total | inr }}</td>
                        <td class="p-2.5 border-b border-black/5 num">{{ row.sharePercent | number:'1.1-1' }}%</td>
                      </tr>
                    } @empty {
                      <tr><td colspan="4" class="p-6 text-center text-xs text-ink-muted">No data for this selection.</td></tr>
                    }
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <h4 class="text-[15.5px] font-semibold text-ink mb-3">Monthly category comparison</h4>
              @if (r.categoryComparison.length === 0) {
                <div class="h-[200px] grid place-items-center text-xs text-ink-subtle">No expenses to compare</div>
              } @else {
                <div class="space-y-2.5 pt-1">
                  @for (bar of r.categoryComparison; track bar.category) {
                    <div class="grid grid-cols-[135px_1fr_56px] items-center gap-2.5 text-xs">
                      <span class="text-right font-medium text-ink-soft truncate">{{ bar.category }}</span>
                      <div class="h-4 rounded-[5px] bg-black/5 overflow-hidden">
                        <div class="h-full rounded-[5px] transition-all duration-300"
                             [style.width.%]="(bar.total / maxComparisonValue()) * 100"
                             [style.background]="bar.color">
                        </div>
                      </div>
                      <span class="font-semibold text-ink num">{{ formatCompact(bar.total) }}</span>
                    </div>
                  }
                </div>
              }
            </div>
          </div>

          <!-- Transactions in Selected Report -->
          <div class="mt-6">
            <div class="flex items-center justify-between mb-3">
              <h4 class="text-[15.5px] font-semibold text-ink">Transactions in selected report</h4>
              <span class="px-2.5 py-0.5 rounded-full text-[11.5px] font-medium bg-black/5 text-ink-soft">
                {{ selectedCategory || 'All categories' }}
              </span>
            </div>

            <div class="overflow-auto">
              <table class="w-full border-separate border-spacing-0 min-w-[780px]">
                <thead>
                  <tr class="text-left text-[11px] uppercase tracking-wider text-ink-muted font-semibold">
                    <th class="p-2.5 border-b border-black/10">Sno</th>
                    <th class="p-2.5 border-b border-black/10">Date</th>
                    <th class="p-2.5 border-b border-black/10">Category</th>
                    <th class="p-2.5 border-b border-black/10">Purpose</th>
                    <th class="p-2.5 border-b border-black/10">Amount</th>
                    <th class="p-2.5 border-b border-black/10">Mode</th>
                    <th class="p-2.5 border-b border-black/10">Remarks</th>
                  </tr>
                </thead>
                <tbody>
                  @for (t of r.transactions; track t.uuid; let i = $index) {
                    <tr class="text-[13px] hover:bg-white/60 transition">
                      <td class="p-3 border-b border-black/5 num">{{ i + 1 }}</td>
                      <td class="p-3 border-b border-black/5 num">{{ t.expenseDate }}</td>
                      <td class="p-3 border-b border-black/5">
                        <span class="px-2.5 py-0.5 rounded-full text-[11.5px] font-medium bg-black/5">{{ t.category }}</span>
                      </td>
                      <td class="p-3 border-b border-black/5 font-semibold">{{ t.purpose }}</td>
                      <td class="p-3 border-b border-black/5 font-semibold num">{{ t.amount | inr }}</td>
                      <td class="p-3 border-b border-black/5">{{ t.paymentMode }}</td>
                      <td class="p-3 border-b border-black/5 text-ink-soft">{{ t.remarks || '—' }}</td>
                    </tr>
                  } @empty {
                    <tr><td colspan="7" class="p-6 text-center text-xs text-ink-muted">No transactions for this report.</td></tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        }
      </div>

      <!-- Project-Wise Comparison Panel -->
      <div class="glass-surface rounded-glass p-6">
        <div class="mb-3">
          <h3 class="text-base font-semibold tracking-tight text-ink">Project-wise expenditure comparison</h3>
          <p class="text-xs text-ink-muted mt-0.5">Portfolio-wide comparison across all AR Developers projects</p>
        </div>

        <div class="overflow-auto">
          <table class="w-full border-separate border-spacing-0 min-w-[740px]">
            <thead>
              <tr class="text-left text-[11px] uppercase tracking-wider text-ink-muted font-semibold">
                <th class="p-2.5 border-b border-black/10">Code</th>
                <th class="p-2.5 border-b border-black/10">Project</th>
                <th class="p-2.5 border-b border-black/10">Status</th>
                <th class="p-2.5 border-b border-black/10">Entries</th>
                <th class="p-2.5 border-b border-black/10">This Month</th>
                <th class="p-2.5 border-b border-black/10">Monthly Budget</th>
                <th class="p-2.5 border-b border-black/10">Pending</th>
                <th class="p-2.5 border-b border-black/10">Total Spend</th>
              </tr>
            </thead>
            <tbody>
              @for (p of comparisonRows(); track p.uuid) {
                <tr class="text-[13px] hover:bg-white/60 transition">
                  <td class="p-3 border-b border-black/5 num text-ink-muted">{{ p.code }}</td>
                  <td class="p-3 border-b border-black/5 font-semibold text-ink">{{ p.name }}</td>
                  <td class="p-3 border-b border-black/5">
                    <span class="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-black/5">{{ p.status }}</span>
                  </td>
                  <td class="p-3 border-b border-black/5 num">{{ p.entriesCount }}</td>
                  <td class="p-3 border-b border-black/5 num">{{ p.currentMonthSpend | inr }}</td>
                  <td class="p-3 border-b border-black/5 num">{{ p.monthlyBudget > 0 ? (p.monthlyBudget | inr) : '—' }}</td>
                  <td class="p-3 border-b border-black/5 num text-apple-orangeInk">{{ p.pendingAmount | inr }}</td>
                  <td class="p-3 border-b border-black/5 font-semibold num">{{ p.totalSpend | inr }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `
})
export class ReportsComponent implements OnInit {
  readonly auth = inject(AuthService);
  readonly projectService = inject(ProjectService);
  private readonly analyticsService = inject(AnalyticsService);
  private readonly route = inject(ActivatedRoute);

  readonly categories = EXPENSE_CATEGORIES;
  readonly report = signal<ReportsPayload | null>(null);
  readonly availableMonths = signal<string[]>([]);
  readonly comparisonRows = signal<ProjectComparisonRow[]>([]);

  projectUuid = '';
  selectedMonth = '';
  selectedCategory = '';
  fromDate = '';
  toDate = '';

  readonly maxComparisonValue = computed(() => {
    const vals = this.report()?.categoryComparison.map((x) => x.total) ?? [];
    return Math.max(...vals, 1);
  });

  ngOnInit(): void {
    this.route.parent?.paramMap.subscribe((params) => {
      this.projectUuid = params.get('projectId') || '';
      if (this.projectUuid) {
        this.projectService.setActiveProjectUuid(this.projectUuid);
        this.reload();
      }
    });
    this.analyticsService.getProjectComparison().subscribe({
      next: (rows) => this.comparisonRows.set(rows)
    });
  }

  reload(): void {
    if (!this.projectUuid) return;
    this.analyticsService
      .getReports(this.projectUuid, {
        month: this.selectedMonth || undefined,
        category: this.selectedCategory || undefined,
        fromDate: this.fromDate || undefined,
        toDate: this.toDate || undefined
      })
      .subscribe({
        next: (res) => {
          this.report.set(res);
          this.availableMonths.set(res.availableMonths);
          if (!this.selectedMonth) {
            this.selectedMonth = res.selectedMonth;
          }
        }
      });
  }

  clearDateRangeAndReload(): void {
    this.fromDate = '';
    this.toDate = '';
    this.reload();
  }

  resetFilters(): void {
    this.selectedCategory = '';
    this.fromDate = '';
    this.toDate = '';
    this.reload();
  }

  formatMonthLabel(ym: string): string {
    return new Date(`${ym}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  }

  formatCompact(val: number): string {
    if (val >= 100000) return `${(val / 100000).toFixed(1)}L`;
    if (val >= 1000) return `${(val / 1000).toFixed(1)}k`;
    return `${Math.round(val)}`;
  }

  downloadMonthly(): void {
    this.analyticsService
      .downloadMonthlyCsv(this.projectUuid, {
        month: this.selectedMonth,
        category: this.selectedCategory || undefined,
        fromDate: this.fromDate || undefined,
        toDate: this.toDate || undefined
      })
      .subscribe({
        next: (blob) => this.triggerBlobDownload(blob, `AR-Developers-report-${this.selectedMonth}.csv`)
      });
  }

  downloadCategory(): void {
    this.analyticsService.downloadCategoryCsv(this.projectUuid).subscribe({
      next: (blob) => this.triggerBlobDownload(blob, 'AR-Developers-category-summary.csv')
    });
  }

  private triggerBlobDownload(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
}