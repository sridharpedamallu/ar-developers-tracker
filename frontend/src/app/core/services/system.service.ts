import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiSuccess, AuthUser, UserRole } from '../models/auth.models';

export interface RestorePreviewSummary {
  format: 'zip' | 'legacy-json';
  exportedAt: string;
  projectsCount: number;
  expensesCount: number;
  attachmentsCount: number;
  enquiriesCount: number;
  vendorsCount: number;
  resourcesCount: number;
}

@Injectable({ providedIn: 'root' })
export class SystemService {
  private readonly http = inject(HttpClient);
  private readonly apiBase = environment.apiBaseUrl;

  downloadFullBackup(): Observable<Blob> {
    return this.http.get(`${this.apiBase}/system/backup`, { responseType: 'blob' });
  }

  previewRestore(file: File): Observable<RestorePreviewSummary> {
    const fd = new FormData();
    fd.append('file', file);
    return this.http
      .post<ApiSuccess<{ summary: RestorePreviewSummary }>>(`${this.apiBase}/system/restore/preview`, fd)
      .pipe(map((r) => r.data.summary));
  }

  commitRestore(file: File): Observable<Record<string, number>> {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('confirmed', 'true');
    return this.http
      .post<ApiSuccess<{ restored: Record<string, number> }>>(`${this.apiBase}/system/restore/commit`, fd)
      .pipe(map((r) => r.data.restored));
  }

  listUsers(): Observable<AuthUser[]> {
    return this.http.get<ApiSuccess<AuthUser[]>>(`${this.apiBase}/users`).pipe(map((r) => r.data));
  }

  createUser(payload: { name: string; email: string; password: string; role: UserRole }): Observable<AuthUser> {
    return this.http.post<ApiSuccess<AuthUser>>(`${this.apiBase}/users`, payload).pipe(map((r) => r.data));
  }

  updateUser(
    uuid: string,
    payload: Partial<{ name: string; role: UserRole; isActive: boolean; password: string }>
  ): Observable<AuthUser> {
    return this.http.patch<ApiSuccess<AuthUser>>(`${this.apiBase}/users/${uuid}`, payload).pipe(map((r) => r.data));
  }
}