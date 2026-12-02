import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiSuccess } from '../models/auth.models';
import { Expense, ExpenseListResponse, ImportPreviewPayload } from '../models/expense.models';

export interface ExpenseFilterParams {
  search?: string;
  category?: string;
  month?: string;
  paymentMode?: string;
  paymentStatus?: string;
  sort?: string;
}

@Injectable({ providedIn: 'root' })
export class ExpenseService {
  private readonly http = inject(HttpClient);

  private projectExpensesUrl(projectUuid: string): string {
    return `${environment.apiBaseUrl}/projects/${projectUuid}/expenses`;
  }

  list(projectUuid: string, filters: ExpenseFilterParams = {}): Observable<ExpenseListResponse> {
    let params = new HttpParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v) params = params.set(k, v);
    });
    return this.http
      .get<ApiSuccess<ExpenseListResponse>>(this.projectExpensesUrl(projectUuid), { params })
      .pipe(map((r) => r.data));
  }

  create(projectUuid: string, formData: FormData): Observable<Expense> {
    return this.http
      .post<ApiSuccess<{ expense: Expense }>>(this.projectExpensesUrl(projectUuid), formData)
      .pipe(map((r) => r.data.expense));
  }

  update(projectUuid: string, expenseUuid: string, formData: FormData): Observable<Expense> {
    return this.http
      .patch<ApiSuccess<{ expense: Expense }>>(`${this.projectExpensesUrl(projectUuid)}/${expenseUuid}`, formData)
      .pipe(map((r) => r.data.expense));
  }

  delete(projectUuid: string, expenseUuid: string): Observable<void> {
    return this.http
      .delete<ApiSuccess<{ deleted: boolean }>>(`${this.projectExpensesUrl(projectUuid)}/${expenseUuid}`)
      .pipe(map(() => void 0));
  }

  deleteAttachment(projectUuid: string, attachmentUuid: string): Observable<void> {
    return this.http
      .delete<ApiSuccess<{ deleted: boolean }>>(
        `${this.projectExpensesUrl(projectUuid)}/attachments/${attachmentUuid}`
      )
      .pipe(map(() => void 0));
  }

  downloadAttachment(projectUuid: string, attachmentUuid: string, inline = true): Observable<Blob> {
    const params = inline ? new HttpParams().set('inline', '1') : new HttpParams();
    return this.http.get(`${this.projectExpensesUrl(projectUuid)}/attachments/${attachmentUuid}/download`, {
      params,
      responseType: 'blob'
    });
  }

  exportCsv(projectUuid: string, filters: ExpenseFilterParams = {}): Observable<Blob> {
    let params = new HttpParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v) params = params.set(k, v);
    });
    return this.http.get(`${this.projectExpensesUrl(projectUuid)}/export/csv`, {
      params,
      responseType: 'blob'
    });
  }

  previewImport(projectUuid: string, file: File): Observable<ImportPreviewPayload> {
    const fd = new FormData();
    fd.append('file', file);
    return this.http
      .post<ApiSuccess<ImportPreviewPayload>>(`${this.projectExpensesUrl(projectUuid)}/import/preview`, fd)
      .pipe(map((r) => r.data));
  }

  commitImport(
    projectUuid: string,
    records: Array<{
      date: string;
      category: string;
      purpose: string;
      amount: number;
      mode: string;
      vendor?: string;
      remarks?: string;
    }>
  ): Observable<{ importedCount: number }> {
    return this.http
      .post<ApiSuccess<{ importedCount: number }>>(`${this.projectExpensesUrl(projectUuid)}/import/commit`, {
        records
      })
      .pipe(map((r) => r.data));
  }
}