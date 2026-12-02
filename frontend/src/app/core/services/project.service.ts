import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap, map } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiSuccess } from '../models/auth.models';
import { ExpenseCategory, PortfolioPayload, Project, ProjectStatus, ProjectUpsertPayload } from '../models/project.models';

@Injectable({ providedIn: 'root' })
export class ProjectService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/projects`;

  private readonly _projects = signal<Project[]>([]);
  private readonly _activeProjectUuid = signal<string>('');
  private readonly _loading = signal<boolean>(false);

  readonly projects = this._projects.asReadonly();
  readonly activeProjectUuid = this._activeProjectUuid.asReadonly();
  readonly loading = this._loading.asReadonly();

  readonly activeProject = computed(() =>
    this._projects().find((p) => p.uuid === this._activeProjectUuid()) ?? null
  );

  readonly ongoingAndUpcoming = computed(() =>
    this._projects().filter((p) => p.status !== 'Completed')
  );

  readonly completed = computed(() =>
    this._projects().filter((p) => p.status === 'Completed')
  );

  setActiveProjectUuid(uuid: string): void {
    this._activeProjectUuid.set(uuid);
  }

  loadPortfolio(): Observable<PortfolioPayload> {
    this._loading.set(true);
    return this.http.get<ApiSuccess<PortfolioPayload>>(this.baseUrl).pipe(
      tap({
        next: (res) => {
          this._projects.set(res.data.projects);
          this._loading.set(false);
        },
        error: () => this._loading.set(false)
      }),
      map((res) => res.data)
    );
  }

  createProject(payload: ProjectUpsertPayload): Observable<Project> {
    return this.http.post<ApiSuccess<{ project: Project }>>(this.baseUrl, payload).pipe(
      tap((res) => this._projects.update((list) => [...list, res.data.project])),
      map((res) => res.data.project)
    );
  }

  updateProject(uuid: string, payload: Partial<ProjectUpsertPayload>): Observable<Project> {
    return this.http.patch<ApiSuccess<{ project: Project }>>(`${this.baseUrl}/${uuid}`, payload).pipe(
      tap((res) =>
        this._projects.update((list) => list.map((p) => (p.uuid === uuid ? res.data.project : p)))
      ),
      map((res) => res.data.project)
    );
  }

  updateStatus(uuid: string, status: ProjectStatus): Observable<Project> {
    return this.http.patch<ApiSuccess<{ project: Project }>>(`${this.baseUrl}/${uuid}/status`, { status }).pipe(
      tap((res) =>
        this._projects.update((list) => list.map((p) => (p.uuid === uuid ? res.data.project : p)))
      ),
      map((res) => res.data.project)
    );
  }

  updateBudgets(
    uuid: string,
    payload: { monthlyBudget?: number; categoryBudgets?: Partial<Record<ExpenseCategory, number>> }
  ): Observable<Project> {
    return this.http.put<ApiSuccess<{ project: Project }>>(`${this.baseUrl}/${uuid}/budgets`, payload).pipe(
      tap((res) =>
        this._projects.update((list) => list.map((p) => (p.uuid === uuid ? res.data.project : p)))
      ),
      map((res) => res.data.project)
    );
  }

  deleteProject(uuid: string): Observable<void> {
    return this.http.delete<ApiSuccess<{ deleted: boolean }>>(`${this.baseUrl}/${uuid}`).pipe(
      tap(() => this._projects.update((list) => list.filter((p) => p.uuid !== uuid))),
      map(() => void 0)
    );
  }
}