import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiSuccess } from '../models/auth.models';
import {
  Enquiry,
  EnquiryStatus,
  PortfolioEnquiriesSummary,
  ProjectEnquiriesPayload
} from '../models/enquiry.models';

@Injectable({ providedIn: 'root' })
export class EnquiryService {
  private readonly http = inject(HttpClient);
  private readonly apiBase = environment.apiBaseUrl;

  private readonly _activeProjectDueCount = signal<number>(0);
  readonly activeProjectDueCount = this._activeProjectDueCount.asReadonly();

  loadPortfolioSummary(): Observable<PortfolioEnquiriesSummary> {
    return this.http
      .get<ApiSuccess<PortfolioEnquiriesSummary>>(`${this.apiBase}/enquiries/portfolio-summary`)
      .pipe(map((r) => r.data));
  }

  listByProject(
    projectUuid: string,
    filters: { search?: string; status?: string; sort?: 'reminder' | 'newest' } = {}
  ): Observable<ProjectEnquiriesPayload> {
    let params = new HttpParams();
    if (filters.search) params = params.set('search', filters.search);
    if (filters.status) params = params.set('status', filters.status);
    if (filters.sort) params = params.set('sort', filters.sort);

    return this.http
      .get<ApiSuccess<ProjectEnquiriesPayload>>(`${this.apiBase}/projects/${projectUuid}/enquiries`, { params })
      .pipe(
        tap((r) => this._activeProjectDueCount.set(r.data.kpis.dueOrOverdue)),
        map((r) => r.data)
      );
  }

  getDetail(projectUuid: string, enquiryUuid: string): Observable<Enquiry> {
    return this.http
      .get<ApiSuccess<{ enquiry: Enquiry }>>(`${this.apiBase}/projects/${projectUuid}/enquiries/${enquiryUuid}`)
      .pipe(map((r) => r.data.enquiry));
  }

  create(
    projectUuid: string,
    payload: {
      customerName: string;
      phone: string;
      email?: string | null;
      enquiryDate?: string;
      interestedUnit?: string | null;
      status: EnquiryStatus;
      nextFollowUpAt?: string | null;
      notes?: string | null;
    }
  ): Observable<Enquiry> {
    return this.http
      .post<ApiSuccess<{ enquiry: Enquiry }>>(`${this.apiBase}/projects/${projectUuid}/enquiries`, payload)
      .pipe(map((r) => r.data.enquiry));
  }

  update(
    projectUuid: string,
    enquiryUuid: string,
    payload: Partial<{
      customerName: string;
      phone: string;
      email?: string | null;
      enquiryDate?: string;
      interestedUnit?: string | null;
      status: EnquiryStatus;
      nextFollowUpAt?: string | null;
      notes?: string | null;
    }>
  ): Observable<Enquiry> {
    return this.http
      .patch<ApiSuccess<{ enquiry: Enquiry }>>(
        `${this.apiBase}/projects/${projectUuid}/enquiries/${enquiryUuid}`,
        payload
      )
      .pipe(map((r) => r.data.enquiry));
  }

  logFollowUp(
    projectUuid: string,
    enquiryUuid: string,
    payload: {
      actionType: 'Call' | 'Site Visit' | 'Note' | 'Snooze' | 'Status Change';
      notes?: string | null;
      markContacted?: boolean;
      nextFollowUpAt?: string | null;
      nextStatus?: EnquiryStatus;
    }
  ): Observable<Enquiry> {
    return this.http
      .post<ApiSuccess<{ enquiry: Enquiry }>>(
        `${this.apiBase}/projects/${projectUuid}/enquiries/${enquiryUuid}/follow-ups`,
        payload
      )
      .pipe(map((r) => r.data.enquiry));
  }

  delete(projectUuid: string, enquiryUuid: string): Observable<void> {
    return this.http
      .delete<ApiSuccess<{ deleted: boolean }>>(`${this.apiBase}/projects/${projectUuid}/enquiries/${enquiryUuid}`)
      .pipe(map(() => void 0));
  }

  syncCalendar(projectUuid: string, enquiryUuid: string): Observable<Enquiry> {
    return this.http
      .post<ApiSuccess<{ enquiry: Enquiry }>>(
        `${this.apiBase}/projects/${projectUuid}/enquiries/${enquiryUuid}/sync-calendar`,
        {}
      )
      .pipe(map((r) => r.data.enquiry));
  }
}