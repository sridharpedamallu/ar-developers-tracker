import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ProjectService } from '../../core/services/project.service';
import { ExpenseService } from '../../core/services/expense.service';
import { AnalyticsService, DashboardPayload } from '../../core/services/analytics.service';
import { InrPipe } from '../../shared/pipes/inr.pipe';
import { Enquiry } from '../../core/models/enquiry.models';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, InrPipe],
  template: `
    @if (loading() && !data()) {
      <div class="glass-surface rounded-glass p-10 text-center text-sm text-ink-muted">
        Loading project financial dashboard…
      </div>
    } @else if (data(); as d) {
      <div>
        <!-- 4 Financial KPI Cards -->
        <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-4">
          <div class="glass-surface rounded-glass p-5 transition hover:-translate-y-0.5">
            <div class="flex items-center justify-between text-xs font-medium text-ink-muted">
              <span>Total expenses till date</span>
              <span class="w-7 h-7 rounded-[9px] bg-apple-blue/10 text-apple-blue grid place-items-center font-semibold">₹</span>
            </div>
            <div class="text-2xl font-semibold tracking-tight text-ink mt-2.5 mb-0.5 num truncate">
              {{ d.kpis.allTimeTotal | inr }}
            </div>
            <div class="text-[11.5px] text-ink-subtle num">
              Paid {{ d.kpis.paidTotal | inr }}
            </div>
          </div>

          <div class="glass-surface rounded-glass p-5 transition hover:-translate-y-0.5">
            <div class="flex items-center justify-between text-xs font-medium text-ink-muted">
              <span>This month</span>
              <span class="w-7 h-7 rounded-[9px] bg-apple-blue/10 text-apple-blue grid place-items-center font-semibold">◫</span>
            </div>
            <div class="text-2xl font-semibold tracking-tight text-ink mt-2.5 mb-0.5 num truncate">
              {{ d.kpis.thisMonthTotal | inr }}
            </div>
            <div class="text-[11.5px] text-ink-subtle">{{ formatMonthLabel(d.kpis.currentMonth) }}</div>
          </div>

          <div class="glass-surface rounded-glass p-5 transition hover:-translate-y-0.5">
            <div class="flex items-center justify-between text-xs font-medium text-ink-muted">
              <span>Budget position</span>
              <span class="w-7 h-7 rounded-[9px] bg-apple-blue/10 text-apple-blue grid place-items-center font-semibold">◒</span>
            </div>
            <div class="text-2xl font-semibold tracking-tight text-ink mt-2.5 mb-0.5 num">
              {{ d.kpis.monthlyBudget > 0 ? d.kpis.utilizationPercent + '%' : 'Not set' }}
            </div>
            <div class="text-[11.5px] text-ink-subtle num">
              @if (d.kpis.monthlyBudget > 0) {
                {{ d.kpis.remainingBudget >= 0 ? (d.kpis.remainingBudget | inr) + ' remaining' : 'Over by ' + (-d.kpis.remainingBudget | inr) }}
              } @else {
                Set a monthly budget in Settings
              }
            </div>
          </div>

          <div class="glass-surface rounded-glass p-5 transition hover:-translate-y-0.5">
            <div class="flex items-center justify-between text-xs font-medium text-ink-muted">
              <span>Total transactions</span>
              <span class="w-7 h-7 rounded-[9px] bg-apple-blue/10 text-apple-blue grid place-items-center font-semibold">≡</span>
            </div>
            <div class="text-2xl font-semibold tracking-tight text-ink mt-2.5 mb-0.5 num">
              {{ d.kpis.transactionCount }}
            </div>
            <div class="text-[11.5px] text-ink-subtle num">
              {{ d.kpis.pendingCount }} pending · {{ d.kpis.pendingTotal | inr }}
            </div>
          </div>
        </div>

        <!-- Charts Row: Monthly Trend SVG + Category Donut SVG -->
        <div class="grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-4 mb-4">
          <!-- Monthly Spend Bar Chart (Custom SVG) -->
          <div class="glass-surface rounded-glass p-6 min-w-0">
            <div class="flex items-center justify-between gap-3 mb-4">
              <div>
                <h3 class="text-base font-semibold tracking-tight text-ink">Monthly expenses</h3>
                <p class="text-xs text-ink-muted mt-0.5">Spend trend over recent months</p>
              </div>
              <select [(ngModel)]="chartMonths" (change)="reload()"
                      class="glass-input !w-auto !rounded-full !py-1.5 !px-3 !text-xs">
                <option [ngValue]="6">6 months</option>
                <option [ngValue]="12">12 months</option>
              </select>
            </div>

            <svg viewBox="0 0 560 220" class="w-full h-[220px] block overflow-visible">
              <defs>
                <linearGradient id="appleBarGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stop-color="#3898ff" />
                  <stop offset="100%" stop-color="#007AFF" />
                </linearGradient>
              </defs>

              <!-- Horizontal Grid Lines & Indian Compact Axis Labels -->
              @for (tick of yAxisTicks(); track tick.y) {
                <line [attr.x1]="54" [attr.y1]="tick.y" [attr.x2]="548" [attr.y2]="tick.y"
                      stroke="rgba(29,29,31,0.06)" stroke-width="1" />
                <text [attr.x]="46" [attr.y]="tick.y + 4" text-anchor="end"
                      fill="#6e6e73" font-size="11" font-weight="500">
                  {{ tick.label }}
                </text>
              }

              <!-- Bars -->
              @for (bar of trendBars(); track bar.month) {
                <rect [attr.x]="bar.x" [attr.y]="bar.y" [attr.width]="bar.width" [attr.height]="bar.height"
                      rx="6" fill="url(#appleBarGrad)">
                  <title>{{ bar.month }}: {{ bar.total | inr }}</title>
                </rect>
                <text [attr.x]="bar.centerX" [attr.y]="211" text-anchor="middle"
                      fill="#6e6e73" font-size="11" font-weight="500">
                  {{ bar.label }}
                </text>
              }
            </svg>
          </div>

          <!-- Category Distribution Donut (Custom SVG) -->
          <div class="glass-surface rounded-glass p-6 min-w-0">
            <div class="flex items-center justify-between gap-3 mb-3">
              <div>
                <h3 class="text-base font-semibold tracking-tight text-ink">Category breakdown</h3>
                <p class="text-xs text-ink-muted mt-0.5">Distribution across expense heads</p>
              </div>
              <span class="px-2.5 py-0.5 rounded-full text-[11.5px] font-medium bg-black/5 text-ink-soft num">
                {{ d.categoryBreakdown.length }} categories
              </span>
            </div>

            @if (d.categoryBreakdown.length === 0) {
              <div class="h-[205px] grid place-items-center text-xs text-ink-subtle">No expense data yet</div>
            } @else {
              <div class="relative flex items-center justify-center h-[200px]">
                <svg viewBox="0 0 200 200" class="w-[190px] h-[190px] -rotate-90">
                  @for (seg of donutSegments(); track seg.category) {
                    <circle cx="100" cy="100" r="74" fill="transparent"
                            [attr.stroke]="seg.color"
                            stroke-width="22"
                            [attr.stroke-dasharray]="seg.dashArray"
                            [attr.stroke-dashoffset]="seg.dashOffset">
                      <title>{{ seg.category }}: {{ seg.total | inr }} ({{ seg.sharePercent }}%)</title>
                    </circle>
                  }
                </svg>
                <div class="absolute text-center pointer-events-none">
                  <b class="block text-lg font-semibold tracking-tight text-ink num">
                    {{ formatCompactInr(d.kpis.allTimeTotal) }}
                  </b>
                  <small class="text-[10px] font-semibold tracking-wider text-ink-muted uppercase">PROJECT SPEND</small>
                </div>
              </div>

              <div class="grid grid-cols-2 gap-x-3.5 gap-y-2 mt-2">
                @for (item of d.categoryBreakdown.slice(0, 6); track item.category) {
                  <div class="flex items-center gap-1.5 text-xs font-medium text-ink-soft min-w-0">
                    <span class="w-2 h-2 rounded-full shrink-0" [style.background]="item.color"></span>
                    <span class="truncate">{{ item.category }}</span>
                    <span class="ml-auto text-ink font-semibold num">{{ item.sharePercent | number:'1.0-0' }}%</span>
                  </div>
                }
              </div>
            }
          </div>
        </div>

        <!-- Budget Health Panel -->
        <div class="glass-surface rounded-glass p-6 mb-4">
          <div class="flex items-center justify-between gap-3 mb-3.5">
            <div>
              <h3 class="text-base font-semibold tracking-tight text-ink">Budget health</h3>
              <p class="text-xs text-ink-muted mt-0.5">Monthly budget compared with recorded project expenses</p>
            </div>
            <a [routerLink]="['/projects', projectUuid, 'settings']" class="pill-btn !py-1.5 !px-3 !text-xs">
              Manage budgets ↗
            </a>
          </div>

          <div class="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <b class="text-[14.5px] font-semibold text-ink">
                {{ d.kpis.monthlyBudget > 0
                  ? (d.kpis.remainingBudget >= 0 ? 'Within monthly budget' : 'Over monthly budget')
                  : 'Monthly budget not configured' }}
              </b>
              <div class="text-xs text-ink-muted">
                {{ d.kpis.monthlyBudget > 0
                  ? d.kpis.utilizationPercent + '% of monthly budget utilized'
                  : 'Add a monthly budget in Settings to monitor project costs.' }}
              </div>
            </div>
            @if (d.kpis.monthlyBudget > 0) {
              <span class="text-xs font-semibold"
                    [ngClass]="d.kpis.remainingBudget >= 0 ? 'text-apple-greenInk' : 'text-apple-red'">
                {{ d.kpis.remainingBudget >= 0 ? '● Under budget' : '● Over budget' }}
              </span>
            }
          </div>

          <div class="h-[7px] rounded-full bg-black/5 overflow-hidden my-2.5">
            <div class="h-full rounded-full transition-all duration-300"
                 [style.width.%]="d.kpis.monthlyBudget > 0 ? (d.kpis.utilizationPercent > 100 ? 100 : d.kpis.utilizationPercent) : 0"
                 [style.background]="d.kpis.remainingBudget < 0
                   ? 'linear-gradient(90deg, #FF9500, #FF3B30)'
                   : 'linear-gradient(90deg, #3898ff, #007AFF)'">
            </div>
          </div>

          <div class="flex items-center justify-between text-xs text-ink-muted num">
            <span>Spent <b class="text-ink">{{ d.kpis.thisMonthTotal | inr }}</b></span>
            <span>Budget <b class="text-ink">{{ d.kpis.monthlyBudget > 0 ? (d.kpis.monthlyBudget | inr) : '—' }}</b></span>
          </div>

          @if (d.categoryBudgetsHealth.length > 0) {
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 mt-4 pt-3 border-t border-black/5">
              @for (cb of d.categoryBudgetsHealth; track cb.category) {
                <div class="text-xs">
                  <div class="flex justify-between text-ink-muted font-medium mb-1 num">
                    <span>{{ cb.category }}</span>
                    <b class="text-ink">{{ cb.spent | inr }} / {{ cb.limit | inr }}</b>
                  </div>
                  <div class="h-[5px] rounded-full bg-black/5 overflow-hidden">
                    <div class="h-full rounded-full"
                         [style.width.%]="cb.percent"
                         [style.background]="cb.isOver ? '#FF3B30' : '#3898ff'">
                    </div>
                  </div>
                </div>
              }
            </div>
          }
        </div>

        <!-- Recent Expenses Table -->
        <div class="glass-surface rounded-glass p-6">
          <div class="flex items-center justify-between gap-3 mb-3.5">
            <div>
              <h3 class="text-base font-semibold tracking-tight text-ink">Recent expenses</h3>
              <p class="text-xs text-ink-muted mt-0.5">
                Latest entries recorded under {{ projectService.activeProject()?.name || 'this project' }}
              </p>
            </div>
            <a [routerLink]="['/projects', projectUuid, 'expenses']" class="pill-btn !py-1.5 !px-3 !text-xs">
              View all →
            </a>
          </div>

          <div class="overflow-auto">
            <table class="w-full border-separate border-spacing-0 min-w-[760px]">
              <thead>
                <tr class="text-left text-[11px] uppercase tracking-wider text-ink-muted font-semibold">
                  <th class="p-2.5 border-b border-black/10">Sno</th>
                  <th class="p-2.5 border-b border-black/10">Date</th>
                  <th class="p-2.5 border-b border-black/10">Category</th>
                  <th class="p-2.5 border-b border-black/10">Purpose</th>
                  <th class="p-2.5 border-b border-black/10">Amount</th>
                  <th class="p-2.5 border-b border-black/10">Mode</th>
                  <th class="p-2.5 border-b border-black/10">Attachments</th>
                </tr>
              </thead>
              <tbody>
                @for (e of d.recentExpenses; track e.uuid; let i = $index) {
                  <tr class="hover:bg-white/60 transition text-[13px]">
                    <td class="p-3 border-b border-black/5 num">{{ i + 1 }}</td>
                    <td class="p-3 border-b border-black/5 num">{{ e.expenseDate }}</td>
                    <td class="p-3 border-b border-black/5">
                      <span class="px-2.5 py-0.5 rounded-full text-[11.5px] font-medium bg-black/5 text-ink-soft">
                        {{ e.category }}
                      </span>
                    </td>
                    <td class="p-3 border-b border-black/5">
                      <b class="font-semibold text-ink">{{ e.purpose }}</b>
                      @if (e.vendorName) {
                        <div class="text-xs text-ink-muted">{{ e.vendorName }}</div>
                      }
                    </td>
                    <td class="p-3 border-b border-black/5 font-semibold num">{{ e.amount | inr }}</td>
                    <td class="p-3 border-b border-black/5">{{ e.paymentMode }}</td>
                    <td class="p-3 border-b border-black/5">
                      @if (e.attachments.length === 0) {
                        <span class="text-xs text-ink-muted">—</span>
                      } @else {
                        @for (att of e.attachments; track att.uuid) {
                          <button type="button" (click)="openBill(att.uuid, att.originalName)"
                                  class="rounded-full px-2.5 py-0.5 text-[11.5px] font-medium bg-apple-blue/10 text-apple-blue hover:bg-apple-blue hover:text-white transition mr-1">
                            ↗ {{ att.originalName.length > 15 ? att.originalName.slice(0, 12) + '…' : att.originalName }}
                          </button>
                        }
                      }
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="7" class="p-8 text-center text-[13.5px] text-ink-muted">
                      No expenses recorded yet. Open Expenses to add your first transaction or import from Excel/PDF.
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      </div>
    }
  `
})
export class DashboardComponent implements OnInit {
  readonly projectService = inject(ProjectService);
  private readonly analyticsService = inject(AnalyticsService);
  private readonly expenseService = inject(ExpenseService);
  private readonly route = inject(ActivatedRoute);

  readonly data = signal<DashboardPayload | null>(null);
  readonly loading = signal(false);

  projectUuid = '';
  chartMonths: 6 | 12 = 6;

  readonly maxMonthlyValue = computed(() => {
    const vals = this.data()?.monthlyTrend.map((m) => m.total) ?? [];
    return Math.max(...vals, 1);
  });

  readonly yAxisTicks = computed(() => {
    const max = this.maxMonthlyValue();
    const top = 16;
    const plotH = 174;
    return [0, 1, 2, 3, 4].map((i) => {
      const val = max * (1 - i / 4);
      const label =
        val >= 10000000
          ? `${(val / 10000000).toFixed(1)}Cr`
          : val >= 100000
            ? `${(val / 100000).toFixed(1)}L`
            : val >= 1000
              ? `${(val / 1000).toFixed(0)}k`
              : `${Math.round(val)}`;
      return { y: top + (plotH * i) / 4, label };
    });
  });

  readonly trendBars = computed(() => {
    const list = this.data()?.monthlyTrend ?? [];
    const max = this.maxMonthlyValue();
    const left = 54;
    const top = 16;
    const plotW = 494;
    const plotH = 174;
    const slotW = list.length > 0 ? plotW / list.length : plotW;
    const barW = Math.min(32, slotW * 0.48);

    return list.map((item, idx) => {
      const centerX = left + (idx + 0.5) * slotW;
      const rawH = (item.total / max) * plotH;
      const height = Math.max(2, rawH);
      return {
        ...item,
        centerX,
        x: centerX - barW / 2,
        y: top + plotH - height,
        width: barW,
        height
      };
    });
  });

  readonly donutSegments = computed(() => {
    const list = this.data()?.categoryBreakdown ?? [];
    const total = list.reduce((a, b) => a + b.total, 0);
    const circumference = 2 * Math.PI * 74;
    let cumulative = 0;

    return list.map((item) => {
      const fraction = total > 0 ? item.total / total : 0;
      const arcLength = fraction * circumference;
      const dashOffset = -cumulative;
      cumulative += arcLength;
      return {
        ...item,
        dashArray: `${arcLength} ${circumference}`,
        dashOffset
      };
    });
  });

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
    this.analyticsService.getDashboard(this.projectUuid, this.chartMonths).subscribe({
      next: (res) => {
        this.data.set(res);
        this.loading.set(false);
      },
      error: () => this.loading.set(false)
    });
  }

  formatMonthLabel(ym: string): string {
    return new Date(`${ym}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  }

  formatCompactInr(val: number): string {
    if (val >= 10000000) return `₹${(val / 10000000).toFixed(2)}Cr`;
    if (val >= 100000) return `₹${(val / 100000).toFixed(2)}L`;
    if (val >= 1000) return `₹${(val / 1000).toFixed(1)}k`;
    return `₹${Math.round(val)}`;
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
      }
    });
  }

  buildWhatsAppUrl(item: Enquiry): string {
    const digits = (item.phone || '').replace(/\D/g, '');
    const normalizedPhone = digits.length === 10 ? `91${digits}` : digits;
    const projectLabel = item.projectName ? ` regarding ${item.projectName}` : '';
    const unitLabel = item.interestedUnit ? ` (${item.interestedUnit})` : '';
    const message = `Hello ${item.customerName}, thank you for contacting AR Developers${projectLabel}${unitLabel}.`;
    return `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(message)}`;
  }
}