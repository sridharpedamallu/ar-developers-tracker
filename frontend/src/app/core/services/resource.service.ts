import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiSuccess } from '../models/auth.models';

export const RESOURCE_CATEGORIES = [
  'House Plan / Architectural',
  'Structural Drawing',
  'Site Document / Land Record',
  'Approval / Permit',
  'Agreement / Contract',
  'BOQ / Estimate',
  'Site Photo / Render',
  'Other'
] as const;

export type ResourceCategory = (typeof RESOURCE_CATEGORIES)[number];

export interface ProjectResource {
  uuid: string;
  title: string;
  category: ResourceCategory;
  documentDate: string;
  versionRef: string | null;
  notes: string | null;
  originalName: string;
  mimeType: string;
  fileSize: number;
}

export interface ResourceListResponse {
  resources: ProjectResource[];
  kpis: {
    totalCount: number;
    categoryCount: number;
    totalSizeBytes: number;
    latestDate: string | null;
  };
}

@Injectable({ providedIn: 'root' })
export class ResourceService {
  private readonly http = inject(HttpClient);

  private url(projectUuid: string): string {
    return `${environment.apiBaseUrl}/projects/${projectUuid}/resources`;
  }

  list(
    projectUuid: string,
    filters: { search?: string; category?: string; sort?: 'newest' | 'oldest' | 'title' } = {}
  ): Observable<ResourceListResponse> {
    let params = new HttpParams();
    if (filters.search?.trim()) params = params.set('search', filters.search.trim());
    if (filters.category) params = params.set('category', filters.category);
    if (filters.sort) params = params.set('sort', filters.sort);

    return this.http.get<ApiSuccess<ResourceListResponse>>(this.url(projectUuid), { params }).pipe(map((r) => r.data));
  }

  create(projectUuid: string, formData: FormData): Observable<ProjectResource> {
    return this.http
      .post<ApiSuccess<{ resource: ProjectResource }>>(this.url(projectUuid), formData)
      .pipe(map((r) => r.data.resource));
  }

  update(projectUuid: string, resourceUuid: string, formData: FormData): Observable<ProjectResource> {
    return this.http
      .patch<ApiSuccess<{ resource: ProjectResource }>>(`${this.url(projectUuid)}/${resourceUuid}`, formData)
      .pipe(map((r) => r.data.resource));
  }

  delete(projectUuid: string, resourceUuid: string): Observable<void> {
    return this.http
      .delete<ApiSuccess<{ deleted: boolean }>>(`${this.url(projectUuid)}/${resourceUuid}`)
      .pipe(map(() => void 0));
  }

  fetchFileBlob(projectUuid: string, resourceUuid: string, download = false): Observable<Blob> {
    const params = download ? new HttpParams().set('download', '1') : new HttpParams();
    return this.http.get(`${this.url(projectUuid)}/${resourceUuid}/file`, {
      params,
      responseType: 'blob'
    });
  }
}