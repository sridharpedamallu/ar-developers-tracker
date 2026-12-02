import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map, tap } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiSuccess } from '../models/auth.models';
import { Vendor, VendorListResponse, VendorType } from '../models/vendor.models';

@Injectable({ providedIn: 'root' })
export class VendorService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/vendors`;

  private readonly _directoryNames = signal<string[]>([]);
  readonly directoryNames = this._directoryNames.asReadonly();

  list(filters: { projectUuid?: string; search?: string; vendorType?: string } = {}): Observable<VendorListResponse> {
    let params = new HttpParams();
    if (filters.projectUuid) params = params.set('projectUuid', filters.projectUuid);
    if (filters.search) params = params.set('search', filters.search);
    if (filters.vendorType) params = params.set('vendorType', filters.vendorType);

    return this.http.get<ApiSuccess<VendorListResponse>>(this.baseUrl, { params }).pipe(
      tap((r) => {
        if (!filters.search && !filters.vendorType) {
          this._directoryNames.set(r.data.vendors.map((v) => v.name));
        }
      }),
      map((r) => r.data)
    );
  }

  create(payload: {
    name: string;
    contactPerson?: string | null;
    phone?: string | null;
    email?: string | null;
    gstin?: string | null;
    vendorType: VendorType;
    address?: string | null;
    remarks?: string | null;
  }): Observable<Vendor> {
    return this.http.post<ApiSuccess<{ vendor: Vendor }>>(this.baseUrl, payload).pipe(map((r) => r.data.vendor));
  }

  update(
    uuid: string,
    payload: Partial<{
      name: string;
      contactPerson?: string | null;
      phone?: string | null;
      email?: string | null;
      gstin?: string | null;
      vendorType: VendorType;
      address?: string | null;
      remarks?: string | null;
    }>
  ): Observable<Vendor> {
    return this.http
      .patch<ApiSuccess<{ vendor: Vendor }>>(`${this.baseUrl}/${uuid}`, payload)
      .pipe(map((r) => r.data.vendor));
  }

  delete(uuid: string): Observable<void> {
    return this.http.delete<ApiSuccess<{ deleted: boolean }>>(`${this.baseUrl}/${uuid}`).pipe(map(() => void 0));
  }

  exportCsv(): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/export/csv`, { responseType: 'blob' });
  }
}