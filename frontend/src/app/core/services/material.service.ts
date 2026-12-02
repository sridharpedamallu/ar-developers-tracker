import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiSuccess } from '../models/auth.models';
import { PaymentMode, PaymentStatus } from '../models/expense.models';

export interface MaterialRecord {
  uuid: string;
  purchaseDate: string;
  materialName: string;
  quantity: number;
  unit: string;
  unitRate: number;
  totalAmount: number;
  isTotalOverridden: boolean;
  supplierName: string | null;
  paymentMode: PaymentMode;
  paymentStatus: PaymentStatus;
  remarks: string | null;
}

export interface MaterialListResponse {
  materials: MaterialRecord[];
  kpis: {
    totalCost: number;
    totalQuantity: number;
    entriesCount: number;
  };
}

@Injectable({ providedIn: 'root' })
export class MaterialService {
  private readonly http = inject(HttpClient);

  private url(projectUuid: string): string {
    return `${environment.apiBaseUrl}/projects/${projectUuid}/materials`;
  }

  list(projectUuid: string, search?: string): Observable<MaterialListResponse> {
    let params = new HttpParams();
    if (search?.trim()) params = params.set('search', search.trim());
    return this.http.get<ApiSuccess<MaterialListResponse>>(this.url(projectUuid), { params }).pipe(map((r) => r.data));
  }

  create(
    projectUuid: string,
    payload: {
      purchaseDate: string;
      materialName: string;
      quantity: number;
      unit: string;
      unitRate: number;
      totalAmount?: number;
      isTotalOverridden?: boolean;
      supplierName?: string | null;
      paymentMode?: PaymentMode;
      paymentStatus?: PaymentStatus;
      remarks?: string | null;
    }
  ): Observable<MaterialRecord> {
    return this.http.post<ApiSuccess<{ material: MaterialRecord }>>(this.url(projectUuid), payload).pipe(map((r) => r.data.material));
  }

  update(
    projectUuid: string,
    materialUuid: string,
    payload: Partial<{
      purchaseDate: string;
      materialName: string;
      quantity: number;
      unit: string;
      unitRate: number;
      totalAmount?: number;
      isTotalOverridden?: boolean;
      supplierName?: string | null;
      paymentMode?: PaymentMode;
      paymentStatus?: PaymentStatus;
      remarks?: string | null;
    }>
  ): Observable<MaterialRecord> {
    return this.http
      .patch<ApiSuccess<{ material: MaterialRecord }>>(`${this.url(projectUuid)}/${materialUuid}`, payload)
      .pipe(map((r) => r.data.material));
  }

  delete(projectUuid: string, materialUuid: string): Observable<void> {
    return this.http.delete<ApiSuccess<{ deleted: boolean }>>(`${this.url(projectUuid)}/${materialUuid}`).pipe(map(() => void 0));
  }

  exportCsv(projectUuid: string): Observable<Blob> {
    return this.http.get(`${this.url(projectUuid)}/export/csv`, { responseType: 'blob' });
  }
}