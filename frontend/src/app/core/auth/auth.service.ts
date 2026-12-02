import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, catchError, map, of, tap } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiSuccess, AuthUser } from '../models/auth.models';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly baseUrl = `${environment.apiBaseUrl}/auth`;

  private readonly _accessToken = signal<string | null>(null);
  private readonly _user = signal<AuthUser | null>(null);
  private readonly _initialized = signal<boolean>(false);

  readonly accessToken = this._accessToken.asReadonly();
  readonly user = this._user.asReadonly();
  readonly initialized = this._initialized.asReadonly();
  readonly isAuthenticated = computed(() => Boolean(this._accessToken() && this._user()));
  readonly isAdmin = computed(() => this._user()?.role === 'Admin');

  bootstrapSession(): Observable<boolean> {
    return this.refreshToken().pipe(
      tap(() => this._initialized.set(true)),
      catchError(() => {
        this._initialized.set(true);
        return of(false);
      })
    );
  }

  login(email: string, password: string): Observable<AuthUser> {
    return this.http
      .post<ApiSuccess<{ accessToken: string; user: AuthUser }>>(
        `${this.baseUrl}/login`,
        { email, password },
        { withCredentials: true }
      )
      .pipe(
        tap((res) => {
          this._accessToken.set(res.data.accessToken);
          this._user.set(res.data.user);
        }),
        map((res) => res.data.user)
      );
  }

  refreshToken(): Observable<boolean> {
    return this.http
      .post<ApiSuccess<{ accessToken: string; user: AuthUser }>>(
        `${this.baseUrl}/refresh`,
        {},
        { withCredentials: true }
      )
      .pipe(
        tap((res) => {
          this._accessToken.set(res.data.accessToken);
          this._user.set(res.data.user);
        }),
        map(() => true),
        catchError(() => {
          this._accessToken.set(null);
          this._user.set(null);
          return of(false);
        })
      );
  }

  logout(): void {
    this.http.post(`${this.baseUrl}/logout`, {}, { withCredentials: true }).subscribe({
      complete: () => this.clearAndRedirect(),
      error: () => this.clearAndRedirect()
    });
  }

  private clearAndRedirect(): void {
    this._accessToken.set(null);
    this._user.set(null);
    void this.router.navigate(['/login']);
  }
}