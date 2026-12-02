import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiSuccess } from '../models/auth.models';

export interface DashboardPayload {
  kpis: {
    allTimeTotal: number;
    thisMonthTotal: number;
    currentMonth: string;
    paidTotal: number;
    pendingTotal: number;
    pendingCount: number;
    transactionCount: number;
    monthlyBudget: number;
    remainingBudget: number;
    utilizationPercent: number;
  };
  monthlyTrend: Array<{ month: string; label: string; total: number }>;
  categoryBreakdown: Array<{ category: string; total: number; color: string; sharePercent: number }>;
  categoryBudgetsHealth: Array<{
    category: string;
    limit: number;
    spent: number;
    percent: number;
    isOver: boolean;
  }>;
  recentExpenses: Array<{
    uuid: string;
    expenseDate: string;
    category: string;
    purpose: string;
    vendorName: string | null;
    amount: number;
    paymentMode: string;
    paymentStatus: 'Paid' | 'Pending';
    attachments: Array<{ uuid: string; originalName: string }>;
  }>;
}

export interface ReportsPayload {
  selectedMonth: string;
  availableMonths: string[];
  stats: {
    totalExpenses: number;
    entriesCount: number;
    categoriesUsed: number;
    averageTransaction: number;
  };
  categorySummary: Array<{
    category: string;
    color: string;
    entries: number;
    total: number;
    sharePercent: number;
  }>;
  categoryComparison: Array<{
    category: string;
    color: string;
    total: number;
  }>;
  transactions: Array<{
    uuid: string;
    expenseDate: string;
    category: string;
    purpose: string;
    amount: number;
    paymentMode: string;
    paymentStatus: 'Paid' | 'Pending';
    vendorName: string | null;
    remarks: string | null;
  }>;
}

export interface ProjectComparisonRow {
  uuid: string;
  code: string;
  name: string;
  status: string;
  totalSpend: number;
  currentMonthSpend: number;
  pendingAmount: number;
  monthlyBudget: number;
  entriesCount: number;
}

@Injectable({ providedIn: 'root' })
export class AnalyticsService {
  private readonly http = inject(HttpClient);
  private readonly apiBase = environment.apiBaseUrl;

  getDashboard(projectUuid: string, months: 6 | 12 = 6): Observable<DashboardPayload> {
    const params = new HttpParams().set('months', String(months));
    return this.http
      .get<ApiSuccess<DashboardPayload>>(`${this.apiBase}/projects/${projectUuid}/analytics/dashboard`, { params })
      .pipe(map((r) => r.data));
  }

  getReports(
    projectUuid: string,
    filters: { month?: string; category?: string; fromDate?: string; toDate?: string } = {}
  ): Observable<ReportsPayload> {
    let params = new HttpParams();
    if (filters.month) params = params.set('month', filters.month);
    if (filters.category) params = params.set('category', filters.category);
    if (filters.fromDate) params = params.set('fromDate', filters.fromDate);
    if (filters.toDate) params = params.set('toDate', filters.toDate);

    return this.http
      .get<ApiSuccess<ReportsPayload>>(`${this.apiBase}/projects/${projectUuid}/analytics/reports`, { params })
      .pipe(map((r) => r.data));
  }

  getProjectComparison(): Observable<ProjectComparisonRow[]> {
    return this.http
      .get<ApiSuccess<{ projects: ProjectComparisonRow[] }>>(`${this.apiBase}/analytics/project-comparison`)
      .pipe(map((r) => r.data.projects));
  }

  downloadMonthlyCsv(
    projectUuid: string,
    filters: { month?: string; category?: string; fromDate?: string; toDate?: string } = {}
  ): Observable<Blob> {
    let params = new HttpParams();
    if (filters.month) params = params.set('month', filters.month);
    if (filters.category) params = params.set('category', filters.category);
    if (filters.fromDate) params = params.set('fromDate', filters.fromDate);
    if (filters.toDate) params = params.set('toDate', filters.toDate);

    return this.http.get(`${this.apiBase}/projects/${projectUuid}/analytics/reports/export/monthly-csv`, {
      params,
      responseType: 'blob'
    });
  }

  downloadCategoryCsv(projectUuid: string): Observable<Blob> {
    return this.http.get(`${this.apiBase}/projects/${projectUuid}/analytics/reports/export/category-csv`, {
      responseType: 'blob'
    });
  }
}