import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { LucidePlus, LucideArrowRight, LucideLogOut } from '@lucide/angular';
import { AuthService } from '../../core/auth/auth.service';
import { ProjectService } from '../../core/services/project.service';
import { Project, ProjectStatus, ProjectUpsertPayload } from '../../core/models/project.models';
import { ProjectModalComponent } from './project-modal.component';
import { EnquiryService } from '../../core/services/enquiry.service';

@Component({
  selector: 'app-portfolio',
  standalone: true,
  imports: [CommonModule, LucidePlus, LucideArrowRight, LucideLogOut, ProjectModalComponent],
  template: `
    <div>
      <!-- Clean Apple Liquid-Glass Portfolio Hero (Finance-Free per AR Tracker.html) -->
      <div class="glass-surface rounded-glass-lg px-7 py-6 mb-8 flex items-center justify-between gap-4 flex-wrap">
        <div class="flex items-center gap-3.5">
          <div class="w-11 h-11 rounded-[14px] flex items-center justify-center text-apple-blue font-bold text-base"
               style="background: linear-gradient(145deg, rgba(255,255,255,.98), rgba(224,237,255,.9)); box-shadow: 0 6px 18px rgba(0,122,255,.15), inset 0 1px 0 #fff, inset 0 0 0 1px rgba(0,122,255,.2)">
            AR
          </div>
          <div>
            <h1 class="text-[26px] sm:text-[30px] font-semibold tracking-tight text-ink leading-tight">
              AR Developers tracker
            </h1>
            <p class="text-xs text-ink-muted">Signed in as {{ auth.user()?.name }} ({{ auth.user()?.role }})</p>
          </div>
        </div>

        <div class="flex items-center gap-2 flex-wrap">
          <div class="hidden sm:block rounded-full px-3.5 py-2 text-xs font-medium text-ink-muted"
               style="background: rgba(255,255,255,.62); box-shadow: inset 0 1px 0 rgba(255,255,255,.95), inset 0 0 0 1px rgba(255,255,255,.55)">
            {{ todayLabel }}
          </div>
          @if (auth.isAdmin()) {
            <button type="button" (click)="openCreateModal()" class="pill-btn-primary">
              <svg lucidePlus class="w-4 h-4"></svg>
              <span>New project</span>
            </button>
          }
          <button type="button" (click)="auth.logout()" class="pill-btn text-apple-red">
            <svg lucideLogOut class="w-3.5 h-3.5"></svg>
            <span>Logout</span>
          </button>
        </div>
      </div>

      @if (toastMessage()) {
        <div class="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-full px-4 py-2 text-xs font-medium text-white shadow-glass-lg"
             style="background: rgba(29,29,31,.88)">
          {{ toastMessage() }}
        </div>
      }

      <!-- Section 1: Ongoing & Upcoming Projects -->
      <section class="mb-9">
        <div class="flex items-end justify-between gap-3 flex-wrap mb-4 px-1">
          <div>
            <h2 class="text-xl font-semibold tracking-tight text-ink flex items-center gap-2">
              <span>Ongoing & Upcoming Projects</span>
              <span class="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-white/80 text-ink-soft border border-black/5">
                {{ projectService.ongoingAndUpcoming().length }}
              </span>
            </h2>
            <p class="text-[13px] text-ink-muted mt-0.5">
              Active and upcoming developments — select a project to open its workspace
            </p>
          </div>
        </div>

        @if (projectService.loading()) {
          <div class="glass-surface rounded-glass p-8 text-center text-sm text-ink-muted">Loading projects…</div>
        } @else if (projectService.ongoingAndUpcoming().length === 0) {
          <div class="glass-surface rounded-glass p-7 text-center text-sm text-ink-muted">
            No ongoing or upcoming projects at the moment.
          </div>
        } @else {
          <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
            @for (p of projectService.ongoingAndUpcoming(); track p.uuid) {
              <div (click)="openWorkspace(p.uuid)"
                   class="glass-surface rounded-[26px] p-6 flex flex-col justify-between gap-5 cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:shadow-glass-lg">
                <div class="flex items-start justify-between gap-3">
                  <div>
                    <div class="flex items-center gap-2 flex-wrap">
                      @if (auth.isAdmin()) {
                        <select [value]="p.status"
                                (click)="$event.stopPropagation()"
                                (change)="onStatusChange(p, $event)"
                                [ngClass]="statusPillClasses(p.status)"
                                class="rounded-full px-3 py-1 text-[11.5px] font-semibold outline-none cursor-pointer">
                          <option value="Upcoming">Upcoming</option>
                          <option value="In Progress">In Progress</option>
                          <option value="Completed">Completed</option>
                        </select>
                      } @else {
                        <span [ngClass]="statusPillClasses(p.status)" class="rounded-full px-3 py-1 text-[11.5px] font-semibold">
                          {{ p.status }}
                        </span>
                      }
                      <span class="text-[11px] font-medium text-ink-muted px-2 py-0.5 rounded-full bg-black/5 num">
                        {{ p.code }}
                      </span>
                    </div>
                    <h3 class="text-[21px] font-semibold tracking-tight text-ink mt-2.5 mb-1">{{ p.name }}</h3>
                    <p class="text-[13.5px] text-ink-muted">{{ p.location || 'Construction Development' }}</p>
                  </div>

                  @if (auth.isAdmin()) {
                    <div class="flex items-center gap-1.5" (click)="$event.stopPropagation()">
                      <button type="button" (click)="openEditModal(p)"
                              class="rounded-full px-2.5 py-1 text-[11.5px] font-medium text-apple-blue hover:bg-apple-blue hover:text-white transition"
                              style="background: rgba(0,122,255,.11)">
                        Edit
                      </button>
                      @if (projectService.projects().length > 1) {
                        <button type="button" (click)="confirmDelete(p)"
                                class="rounded-full px-2.5 py-1 text-[11.5px] font-medium text-apple-red hover:bg-apple-red hover:text-white transition"
                                style="background: rgba(255,59,48,.11)">
                          Delete
                        </button>
                      }
                    </div>
                  }
                </div>

                <div class="pt-3.5 border-t border-black/5 flex items-center justify-between gap-3">
                  <span class="text-xs text-ink-muted">Dashboard · Expenses · Enquiries · Resources</span>
                  <span class="text-[13.5px] font-semibold text-apple-blue inline-flex items-center gap-1">
                    Open workspace
                    <svg lucideArrowRight class="w-4 h-4"></svg>
                  </span>
                </div>
              </div>
            }
          </div>
        }
      </section>

      <!-- Section 2: Recent Enquiries Glimpse (Populated in Phase 4) -->
      <section class="mb-9">
        <div class="flex items-end justify-between gap-3 flex-wrap mb-4 px-1">
          <div>
            <h2 class="text-xl font-semibold tracking-tight text-ink flex items-center gap-2">
              <span>Recent Enquiries</span>
              <span class="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-white/80 text-ink-soft border border-black/5">0</span>
            </h2>
            <p class="text-[13px] text-ink-muted mt-0.5">
              Glimpse of client enquiries and follow-up schedules across projects (enabled in Phase 4)
            </p>
          </div>
        </div>
        <div class="glass-surface rounded-[22px] p-6 text-center text-[13.5px] text-ink-muted">
          Client enquiries and callback reminders will appear here once Phase 4 is active.
        </div>
      </section>

      <!-- Section 3: Completed Projects -->
      <section>
        <div class="flex items-end justify-between gap-3 flex-wrap mb-4 px-1">
          <div>
            <h2 class="text-xl font-semibold tracking-tight text-ink flex items-center gap-2">
              <span>Completed Projects</span>
              <span class="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-white/80 text-ink-soft border border-black/5">
                {{ projectService.completed().length }}
              </span>
            </h2>
            <p class="text-[13px] text-ink-muted mt-0.5">
              Delivered developments and archived financial & enquiry records
            </p>
          </div>
        </div>

        @if (projectService.completed().length === 0) {
          <div class="glass-surface rounded-[22px] p-6 text-center text-[13.5px] text-ink-muted">
            No completed projects yet. Change any project's status to <b>Completed</b> when delivered.
          </div>
        } @else {
          <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
            @for (p of projectService.completed(); track p.uuid) {
              <div (click)="openWorkspace(p.uuid)"
                   class="glass-surface rounded-[26px] p-6 flex flex-col justify-between gap-5 cursor-pointer opacity-90 hover:opacity-100 transition">
                <div class="flex items-start justify-between gap-3">
                  <div>
                    <div class="flex items-center gap-2">
                      @if (auth.isAdmin()) {
                        <select [value]="p.status"
                                (click)="$event.stopPropagation()"
                                (change)="onStatusChange(p, $event)"
                                [ngClass]="statusPillClasses(p.status)"
                                class="rounded-full px-3 py-1 text-[11.5px] font-semibold outline-none cursor-pointer">
                          <option value="Upcoming">Upcoming</option>
                          <option value="In Progress">In Progress</option>
                          <option value="Completed">Completed</option>
                        </select>
                      } @else {
                        <span [ngClass]="statusPillClasses(p.status)" class="rounded-full px-3 py-1 text-[11.5px] font-semibold">
                          {{ p.status }}
                        </span>
                      }
                      <span class="text-[11px] font-medium text-ink-muted px-2 py-0.5 rounded-full bg-black/5 num">
                        {{ p.code }}
                      </span>
                    </div>
                    <h3 class="text-[21px] font-semibold tracking-tight text-ink mt-2.5 mb-1">{{ p.name }}</h3>
                    <p class="text-[13.5px] text-ink-muted">{{ p.location || 'Completed Development' }}</p>
                  </div>

                  @if (auth.isAdmin()) {
                    <div class="flex items-center gap-1.5" (click)="$event.stopPropagation()">
                      <button type="button" (click)="openEditModal(p)"
                              class="rounded-full px-2.5 py-1 text-[11.5px] font-medium text-apple-blue"
                              style="background: rgba(0,122,255,.11)">
                        Edit
                      </button>
                    </div>
                  }
                </div>

                <div class="pt-3.5 border-t border-black/5 flex items-center justify-between gap-3">
                  <span class="text-xs text-ink-muted">Archived workspace records preserved</span>
                  <span class="text-[13.5px] font-semibold text-apple-blue inline-flex items-center gap-1">
                    Open workspace
                    <svg lucideArrowRight class="w-4 h-4"></svg>
                  </span>
                </div>
              </div>
            }
          </div>
        }
      </section>

      <app-project-modal
        [open]="modalOpen()"
        [project]="editingProject()"
        (closed)="modalOpen.set(false)"
        (saved)="saveProject($event)">
      </app-project-modal>
    </div>
  `
})
export class PortfolioComponent implements OnInit {
  readonly auth = inject(AuthService);
  readonly projectService = inject(ProjectService);
  private readonly router = inject(Router);

  readonly modalOpen = signal(false);
  readonly editingProject = signal<Project | null>(null);
  readonly toastMessage = signal<string | null>(null);
  readonly enquiryService = inject(EnquiryService);


  readonly todayLabel = new Date().toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });

  ngOnInit(): void {
    this.projectService.loadPortfolio().subscribe();
    this.enquiryService.loadPortfolioSummary().subscribe();
  }

  statusPillClasses(status: ProjectStatus): string {
    if (status === 'Completed') return 'bg-black/10 text-ink-soft';
    if (status === 'Upcoming') return 'bg-apple-blue/15 text-apple-blue';
    return 'bg-apple-green/15 text-apple-greenInk';
  }

  openWorkspace(uuid: string): void {
    this.projectService.setActiveProjectUuid(uuid);
    void this.router.navigate(['/projects', uuid, 'dashboard']);
  }

  openCreateModal(): void {
    this.editingProject.set(null);
    this.modalOpen.set(true);
  }

  openEditModal(p: Project): void {
    this.editingProject.set(p);
    this.modalOpen.set(true);
  }

  onStatusChange(p: Project, ev: Event): void {
    const nextStatus = (ev.target as HTMLSelectElement).value as ProjectStatus;
    this.projectService.updateStatus(p.uuid, nextStatus).subscribe({
      next: () => this.showToast(`${p.name} marked as ${nextStatus}`),
      error: (err) => this.showToast(err?.error?.error?.message || 'Unable to update status')
    });
  }

  saveProject(payload: ProjectUpsertPayload): void {
    const existing = this.editingProject();
    const req$ = existing
      ? this.projectService.updateProject(existing.uuid, payload)
      : this.projectService.createProject(payload);

    req$.subscribe({
      next: () => {
        this.modalOpen.set(false);
        this.showToast(existing ? 'Project updated' : 'Project created');
      },
      error: (err) => this.showToast(err?.error?.error?.message || 'Failed to save project')
    });
  }

  confirmDelete(p: Project): void {
    if (!window.confirm(`Delete "${p.name}"? This archives the project and hides it from the active portfolio.`)) {
      return;
    }
    this.projectService.deleteProject(p.uuid).subscribe({
      next: () => this.showToast('Project deleted'),
      error: (err) => this.showToast(err?.error?.error?.message || 'Could not delete project')
    });
  }

  private showToast(msg: string): void {
    this.toastMessage.set(msg);
    setTimeout(() => this.toastMessage.set(null), 2800);
  }
}