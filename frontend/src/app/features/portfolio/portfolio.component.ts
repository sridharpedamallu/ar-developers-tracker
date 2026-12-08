import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { LucidePlus, LucideArrowRight, LucideLogOut } from '@lucide/angular';
import { AuthService } from '../../core/auth/auth.service';
import { ProjectService } from '../../core/services/project.service';
import { Project, ProjectStatus, ProjectUpsertPayload } from '../../core/models/project.models';
import { ProjectModalComponent } from './project-modal.component';
import { EnquiryService } from '../../core/services/enquiry.service';
import { Enquiry, EnquiryStatus, PortfolioEnquiriesSummary } from '../../core/models/enquiry.models';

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

      <!-- Section 2: Due Follow-ups & Recent Enquiries -->
      <section class="mb-9">
        <div class="flex items-end justify-between gap-3 flex-wrap mb-4 px-1">
          <div>
            <h2 class="text-xl font-semibold tracking-tight text-ink flex items-center gap-2 flex-wrap">
              <span>Follow-up Reminders & Recent Enquiries</span>
              <span class="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-white/80 text-ink-soft border border-black/5 num">
                {{ enquirySummary()?.totalCount ?? 0 }}
              </span>
              @if ((enquirySummary()?.dueCount ?? 0) > 0) {
                <span class="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-apple-red/12 text-apple-red num">
                  {{ enquirySummary()?.dueCount }} due
                </span>
              }
            </h2>
            <p class="text-[13px] text-ink-muted mt-0.5">
              Callback reminders due today or overdue, plus latest client enquiries across projects
            </p>
          </div>
        </div>

        @if (enquiriesLoading()) {
          <div class="glass-surface rounded-[22px] p-6 text-center text-[13.5px] text-ink-muted">
            Loading client enquiries & follow-ups…
          </div>
        } @else if (highlightedEnquiries().length === 0) {
          <div class="glass-surface rounded-[22px] p-6 text-center text-[13.5px] text-ink-muted">
            No active client enquiries yet. Open any project's <b>Enquiries</b> tab to log leads and schedule follow-up reminders.
          </div>
        } @else {
          <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            @for (item of highlightedEnquiries(); track item.uuid) {
              <div (click)="openProjectEnquiries(item.projectUuid)"
                   [class.cursor-pointer]="!!item.projectUuid"
                   class="glass-surface rounded-[22px] p-5 flex flex-col justify-between gap-3 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-glass">
                <div>
                  <div class="flex items-start justify-between gap-2.5">
                    <div class="min-w-0">
                      <div class="flex items-center gap-1.5 flex-wrap mb-1">
                        @if (item.projectName) {
                          <span class="px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-black/5 text-ink-soft">
                            {{ item.projectName }}
                          </span>
                        }
                        <span [ngClass]="enquiryStatusClass(item.status)"
                              class="px-2 py-0.5 rounded-full text-[10.5px] font-semibold">
                          {{ item.status }}
                        </span>
                      </div>
                      <h3 class="text-[15.5px] font-semibold text-ink truncate">{{ item.customerName }}</h3>
                      <div class="flex items-center gap-2 flex-wrap mt-1">
                        <a [href]="'tel:' + item.phone"
                           (click)="$event.stopPropagation()"
                           class="text-[12.5px] font-medium text-apple-blue hover:underline num">
                          ☎ {{ item.phone }}
                        </a>
                        @if (item.phone) {
                          <a [href]="buildWhatsAppUrl(item)"
                             target="_blank"
                             rel="noopener noreferrer"
                             (click)="$event.stopPropagation()"
                             title="Message customer on WhatsApp"
                             class="rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold bg-apple-green/15 text-apple-greenInk hover:bg-apple-green hover:text-white transition">
                            WhatsApp ↗
                          </a>
                        }
                      </div>
                    </div>
                  </div>

                  <div class="mt-2.5 text-xs text-ink-muted space-y-0.5">
                    @if (item.interestedUnit) {
                      <div>Unit: <span class="font-medium text-ink-soft">{{ item.interestedUnit }}</span></div>
                    }
                    @if (item.notes) {
                      <p class="line-clamp-2 text-ink-muted">{{ item.notes }}</p>
                    }
                  </div>
                </div>

                <div class="pt-2.5 border-t border-black/5 flex items-center justify-between gap-2 flex-wrap">
                  <span class="text-[11.5px] truncate" [ngClass]="reminderTextClass(item)">
                    {{ item.isDue ? '🔔' : '⏰' }} {{ reminderLabel(item) }}
                  </span>

                  <div class="flex items-center gap-1.5 shrink-0" (click)="$event.stopPropagation()">
                    @if (item.googleCalendarEventLink) {
                      <a [href]="item.googleCalendarEventLink"
                         target="_blank"
                         rel="noopener noreferrer"
                         title="Open scheduled event in Google Calendar"
                         class="rounded-full px-2.5 py-0.5 text-[11px] font-semibold bg-apple-blue/10 text-apple-blue hover:bg-apple-blue hover:text-white transition">
                        Calendar ↗
                      </a>
                    } @else if (auth.isAdmin() && item.projectUuid && item.nextFollowUpAt && item.status !== 'Converted' && item.status !== 'Closed') {
                      <button type="button"
                              (click)="onSyncCalendar(item)"
                              [disabled]="syncingCalendarUuid() === item.uuid"
                              title="Sync follow-up date to Google Calendar"
                              class="rounded-full px-2.5 py-0.5 text-[11px] font-medium bg-apple-blue/10 text-apple-blue hover:bg-apple-blue hover:text-white disabled:opacity-50 transition">
                        {{ syncingCalendarUuid() === item.uuid ? 'Syncing…' : 'Sync Cal' }}
                      </button>
                    }
                  </div>
                </div>
              </div>
            }
          </div>
        }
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
  readonly enquiryService = inject(EnquiryService);
  private readonly router = inject(Router);

  readonly modalOpen = signal(false);
  readonly editingProject = signal<Project | null>(null);
  readonly toastMessage = signal<string | null>(null);

  readonly enquirySummary = signal<PortfolioEnquiriesSummary | null>(null);
  readonly enquiriesLoading = signal(false);
  readonly syncingCalendarUuid = signal<string | null>(null);

  readonly highlightedEnquiries = computed<Enquiry[]>(() => {
    const summary = this.enquirySummary();
    if (!summary) return [];
    const seen = new Set<string>();
    const combined: Enquiry[] = [];
    for (const item of [...summary.dueEnquiries, ...summary.recentEnquiries]) {
      if (!seen.has(item.uuid)) {
        seen.add(item.uuid);
        combined.push(item);
      }
    }
    return combined.slice(0, 6);
  });

  readonly todayLabel = new Date().toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });

  ngOnInit(): void {
    this.projectService.loadPortfolio().subscribe();
    this.loadEnquirySummary();
  }

  private loadEnquirySummary(): void {
    this.enquiriesLoading.set(true);
    this.enquiryService.loadPortfolioSummary().subscribe({
      next: (summary) => {
        this.enquirySummary.set(summary);
        this.enquiriesLoading.set(false);
      },
      error: () => this.enquiriesLoading.set(false)
    });
  }

  statusPillClasses(status: ProjectStatus): string {
    if (status === 'Completed') return 'bg-black/10 text-ink-soft';
    if (status === 'Upcoming') return 'bg-apple-blue/15 text-apple-blue';
    return 'bg-apple-green/15 text-apple-greenInk';
  }

  enquiryStatusClass(status: EnquiryStatus): string {
    if (status === 'Converted' || status === 'Site Visited') return 'bg-apple-green/15 text-apple-greenInk';
    if (status === 'Closed') return 'bg-apple-red/10 text-apple-red';
    if (status === 'New') return 'bg-apple-blue/10 text-apple-blue';
    return 'bg-apple-orange/15 text-apple-orangeInk';
  }

  reminderTextClass(item: Enquiry): string {
    if (item.reminderKind === 'overdue') return 'text-apple-red font-semibold';
    if (item.reminderKind === 'due-today') return 'text-apple-orangeInk font-semibold';
    if (item.reminderKind === 'upcoming') return 'text-apple-blue font-medium';
    return 'text-ink-muted';
  }

  reminderLabel(item: Enquiry): string {
    if (!item.nextFollowUpAt || item.status === 'Converted' || item.status === 'Closed') {
      return 'No follow-up scheduled';
    }
    const formatted = new Date(item.nextFollowUpAt).toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
    if (item.reminderKind === 'overdue') return `Overdue · ${formatted}`;
    if (item.reminderKind === 'due-today') return `Due Today · ${formatted}`;
    return `Remind · ${formatted}`;
  }

  buildWhatsAppUrl(item: Enquiry): string {
    const digits = (item.phone || '').replace(/\D/g, '');
    const normalizedPhone = digits.length === 10 ? `91${digits}` : digits;
    const projectLabel = item.projectName ? ` regarding ${item.projectName}` : '';
    const unitLabel = item.interestedUnit ? ` (${item.interestedUnit})` : '';
    const message = `Hello ${item.customerName}, thank you for contacting AR Developers${projectLabel}${unitLabel}.`;
    return `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(message)}`;
  }

  onSyncCalendar(item: Enquiry): void {
    if (!item.projectUuid || this.syncingCalendarUuid() === item.uuid) return;

    this.syncingCalendarUuid.set(item.uuid);
    this.enquiryService
      .syncCalendar(item.projectUuid, item.uuid)
      .pipe(finalize(() => this.syncingCalendarUuid.set(null)))
      .subscribe({
        next: (updated) => {
          if (!updated?.uuid) {
            this.loadEnquirySummary();
            this.showToast('Synced to Google Calendar');
            return;
          }
          this.enquirySummary.update((curr) => {
            if (!curr) return curr;
            const patchList = (rows: Enquiry[]) =>
              rows.map((row) => (row.uuid === updated.uuid ? { ...row, ...updated } : row));
            return {
              ...curr,
              dueEnquiries: patchList(curr.dueEnquiries),
              recentEnquiries: patchList(curr.recentEnquiries)
            };
          });
          this.showToast(
            updated.googleCalendarEventLink
              ? 'Synced to Google Calendar'
              : 'No follow-up scheduled to sync'
          );
        },
        error: (err) => {
          this.showToast(err?.error?.error?.message || 'Calendar sync failed');
        }
      });
  }

  openWorkspace(uuid: string): void {
    this.projectService.setActiveProjectUuid(uuid);
    void this.router.navigate(['/projects', uuid, 'dashboard']);
  }

  openProjectEnquiries(projectUuid: string | null): void {
    if (!projectUuid) return;
    this.projectService.setActiveProjectUuid(projectUuid);
    void this.router.navigate(['/projects', projectUuid, 'enquiries']);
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