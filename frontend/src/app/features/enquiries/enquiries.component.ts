import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { LucidePlus, LucideHistory } from '@lucide/angular';
import { AuthService } from '../../core/auth/auth.service';
import { ProjectService } from '../../core/services/project.service';
import { EnquiryService } from '../../core/services/enquiry.service';
import { ENQUIRY_STATUSES, Enquiry, EnquiryStatus } from '../../core/models/enquiry.models';
import { EnquiryModalComponent } from './enquiry-modal.component';
import { FollowUpHistoryModalComponent } from './follow-up-history-modal.component';
import { finalize } from 'rxjs/internal/operators/finalize';

@Component({
  selector: 'app-enquiries',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    LucidePlus,
    LucideHistory,
    EnquiryModalComponent,
    FollowUpHistoryModalComponent
  ],
  template: `
    <div class="glass-surface rounded-glass p-6">
  <!-- Toolbar -->
  <div class="flex items-center justify-between gap-3.5 flex-wrap mb-4">
    <div>
      <h3 class="text-[16.5px] font-semibold tracking-tight text-ink">Client enquiries & follow-up reminders</h3>
      <div class="text-xs text-ink-muted mt-0.5">
        Manage leads, site visits and scheduled callback reminders for {{ projectService.activeProject()?.name || 'project' }}
      </div>
    </div>

    <div class="flex items-center gap-2 flex-wrap">
      <input [(ngModel)]="search" (input)="reload()" placeholder="Search client, phone or unit…"
             class="glass-input !w-auto min-w-[205px]">

      <select [(ngModel)]="statusFilter" (change)="reload()" class="glass-input !w-auto">
        <option value="">All statuses</option>
        @for (st of statuses; track st) {
          <option [value]="st">{{ st }}</option>
        }
      </select>

      <select [(ngModel)]="sort" (change)="reload()" class="glass-input !w-auto">
        <option value="reminder">Sort: Next reminder due</option>
        <option value="newest">Sort: Recently added</option>
      </select>

      @if (auth.isAdmin()) {
        <button type="button" (click)="openAddModal()" class="pill-btn-primary">
          <svg lucidePlus class="w-4 h-4"></svg>
          <span>New enquiry</span>
        </button>
      }
    </div>
  </div>

  <!-- 4 Mini KPIs -->
  <div class="flex gap-3 flex-wrap mb-5">
    <div class="rounded-[15px] px-4 py-2.5 bg-white/65 border border-black/5">
      <small class="block text-[11.5px] font-medium text-ink-muted">Total enquiries</small>
      <b class="text-[17.5px] font-semibold text-ink num">{{ kpis().total }}</b>
    </div>
    <div class="rounded-[15px] px-4 py-2.5 bg-white/65 border border-black/5">
      <small class="block text-[11.5px] font-medium text-ink-muted">Due / Overdue follow-ups</small>
      <b class="text-[17.5px] font-semibold text-apple-red num">{{ kpis().dueOrOverdue }}</b>
    </div>
    <div class="rounded-[15px] px-4 py-2.5 bg-white/65 border border-black/5">
      <small class="block text-[11.5px] font-medium text-ink-muted">Upcoming scheduled</small>
      <b class="text-[17.5px] font-semibold text-apple-blue num">{{ kpis().upcoming }}</b>
    </div>
    <div class="rounded-[15px] px-4 py-2.5 bg-white/65 border border-black/5">
      <small class="block text-[11.5px] font-medium text-ink-muted">Converted</small>
      <b class="text-[17.5px] font-semibold text-apple-greenInk num">{{ kpis().converted }}</b>
    </div>
  </div>

  <!-- 3-Column Enquiry Cards -->
  @if (loading()) {
    <div class="p-8 text-center text-sm text-ink-muted">Loading enquiries…</div>
  } @else if (enquiries().length === 0) {
    <div class="p-8 text-center text-[13.5px] text-ink-muted">
      No enquiries recorded for {{ projectService.activeProject()?.name || 'this project' }} yet.
    </div>
  } @else {
    <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
      @for (item of enquiries(); track item.uuid) {
        <div class="rounded-[22px] p-5 bg-white/75 border flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:shadow-glass"
             [ngClass]="item.reminderKind === 'overdue'
               ? 'border-apple-red/40'
               : item.reminderKind === 'due-today'
                 ? 'border-apple-orange/45'
                 : 'border-white/70'">
          <div>
            <div class="flex items-start justify-between gap-2.5">
              <div class="flex items-center gap-2.5 min-w-0">
                <div class="w-10 h-10 rounded-[12px] bg-apple-blue/10 text-apple-blue grid place-items-center font-semibold text-[15px] shrink-0">
                  {{ item.customerName.slice(0, 1).toUpperCase() }}
                </div>
                <div class="min-w-0">
                  <h4 class="text-[15.5px] font-semibold text-ink truncate">{{ item.customerName }}</h4>
                  <div class="flex items-center gap-2 flex-wrap mt-0.5">
                    <a [href]="'tel:' + item.phone" class="text-[13px] font-medium text-apple-blue hover:underline">
                      ☎ {{ item.phone }}
                    </a>
                    @if (item.phone) {
                      <a [href]="buildWhatsAppUrl(item)"
                         target="_blank"
                         rel="noopener noreferrer"
                         title="Message customer on WhatsApp"
                         class="rounded-full px-2 py-0.5 text-[10.5px] font-semibold bg-apple-green/15 text-apple-greenInk hover:bg-apple-green hover:text-white transition">
                        WhatsApp ↗
                      </a>
                    }
                  </div>
                </div>
              </div>
              <span [ngClass]="statusBadgeClass(item.status)"
                    class="px-2.5 py-0.5 rounded-full text-[11.5px] font-medium whitespace-nowrap">
                {{ item.status }}
              </span>
            </div>

            <div class="my-3.5 p-3 rounded-[14px] bg-white/60 border border-black/5 space-y-1 text-xs text-ink-soft">
              <div>Unit / Plot interest: <strong class="font-semibold text-ink">{{ item.interestedUnit || 'General enquiry' }}</strong></div>
              <div>Added on: <span class="num">{{ item.enquiryDate }}</span></div>
              @if (item.lastContactedAt) {
                <div>Last contacted: <span class="num">{{ item.lastContactedAt | date:'d MMM y, h:mm a' }}</span></div>
              }
              @if (item.notes) {
                <p class="text-ink-muted leading-relaxed pt-0.5">{{ item.notes }}</p>
              }
            </div>
          </div>

          <div>
            <!-- Color-Coded Reminder Box -->
            <div class="flex items-center justify-between gap-2 px-3 py-2 rounded-[13px] text-xs mb-3"
                 [ngClass]="reminderBoxClass(item)">
              <span class="truncate">
                {{ item.isDue ? '🔔' : '⏰' }} {{ reminderLabel(item) }}
              </span>
              <div class="flex items-center gap-1.5 shrink-0">
                @if (item.googleCalendarEventLink) {
                  <a [href]="item.googleCalendarEventLink"
                     target="_blank"
                     rel="noopener noreferrer"
                     title="Open scheduled event in Google Calendar"
                     class="rounded-full px-2.5 py-0.5 text-[11px] font-semibold bg-white/80 text-apple-blue hover:bg-apple-blue hover:text-white transition">
                    Calendar ↗
                  </a>
                }
                @if (item.isDue && auth.isAdmin()) {
                  <button type="button" (click)="snoozeOneDay(item)"
                          class="rounded-full px-2.5 py-0.5 text-[11px] font-semibold bg-apple-green/15 text-apple-greenInk hover:bg-apple-green hover:text-white transition">
                    +1d
                  </button>
                }
              </div>
            </div>

            <!-- Card Footer Actions -->
            <div class="pt-2.5 border-t border-black/5 flex items-center justify-between gap-2 flex-wrap">
              <div class="flex items-center gap-1.5 flex-wrap">
                @if (auth.isAdmin()) {
                  <button type="button" (click)="markContacted(item)"
                          class="rounded-full px-2.5 py-1 text-[11.5px] font-medium bg-apple-green/15 text-apple-greenInk hover:bg-apple-green hover:text-white transition">
                    ✓ Contacted
                  </button>
                }
                <button type="button" (click)="openHistory(item)"
                        class="rounded-full px-2.5 py-1 text-[11.5px] font-medium bg-black/5 text-ink-soft hover:bg-black/10 transition inline-flex items-center gap-1">
                  <svg lucideHistory class="w-3 h-3"></svg>
                  <span>History</span>
                </button>
                @if (auth.isAdmin() && item.nextFollowUpAt && item.status !== 'Converted' && item.status !== 'Closed') {
                  <button type="button"
                          (click)="onSyncCalendar(item)"
                          [disabled]="syncingCalendarUuid() === item.uuid"
                          title="Sync follow-up date to Google Calendar"
                          class="rounded-full px-2.5 py-1 text-[11.5px] font-medium bg-apple-blue/10 text-apple-blue hover:bg-apple-blue hover:text-white disabled:opacity-50 transition">
                    {{ syncingCalendarUuid() === item.uuid ? 'Syncing…' : (item.googleCalendarEventId ? 'Re-sync Cal' : 'Sync Cal') }}
                  </button>
                }
              </div>

              @if (auth.isAdmin()) {
                <div class="flex items-center gap-1.5">
                  <button type="button" (click)="openEditModal(item)"
                          class="rounded-full px-2.5 py-1 text-[11.5px] font-medium bg-apple-blue/10 text-apple-blue hover:bg-apple-blue hover:text-white transition">
                    Edit / Remind
                  </button>
                  <button type="button" (click)="deleteEnquiry(item)"
                          class="rounded-full px-2.5 py-1 text-[11.5px] font-medium bg-apple-red/10 text-apple-red hover:bg-apple-red hover:text-white transition">
                    Delete
                  </button>
                </div>
              }
            </div>
          </div>
        </div>
      }
    </div>
  }

  <div class="text-xs text-ink-muted mt-3.5 num">
    Showing {{ enquiries().length }} of {{ kpis().total }} enquiries
  </div>
</div>

<!-- Fixed overlays kept outside .glass-surface so they center against the full viewport -->
@if (toastMessage()) {
  <div class="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-full px-4 py-2 text-xs font-medium text-white shadow-glass-lg"
       style="background: rgba(29,29,31,.88)">
    {{ toastMessage() }}
  </div>
}

<app-enquiry-modal
  [open]="modalOpen()"
  [projectName]="projectService.activeProject()?.name || ''"
  [enquiry]="editingEnquiry()"
  (closed)="modalOpen.set(false)"
  (saved)="saveEnquiry($event)">
</app-enquiry-modal>

<app-follow-up-history-modal
  [open]="historyOpen()"
  [canEdit]="auth.isAdmin()"
  [enquiry]="historyEnquiry()"
  (closed)="historyOpen.set(false)"
  (logged)="onFollowUpLogged($event)">
</app-follow-up-history-modal>
  `
})
export class EnquiriesComponent implements OnInit {
  readonly auth = inject(AuthService);
  readonly projectService = inject(ProjectService);
  private readonly enquiryService = inject(EnquiryService);
  private readonly route = inject(ActivatedRoute);

  readonly statuses = ENQUIRY_STATUSES;
  readonly enquiries = signal<Enquiry[]>([]);
  readonly kpis = signal({ total: 0, dueOrOverdue: 0, upcoming: 0, converted: 0 });
  readonly loading = signal(false);

  readonly modalOpen = signal(false);
  readonly editingEnquiry = signal<Enquiry | null>(null);
  readonly historyOpen = signal(false);
  readonly historyEnquiry = signal<Enquiry | null>(null);
  readonly toastMessage = signal<string | null>(null);

  readonly syncingCalendarUuid = signal<string | null>(null);

  projectUuid = '';
  search = '';
  statusFilter = '';
  sort: 'reminder' | 'newest' = 'reminder';

  ngOnInit(): void {
    this.route.parent?.paramMap.subscribe((params) => {
      this.projectUuid = params.get('projectId') || '';
      if (this.projectUuid) {
        this.projectService.setActiveProjectUuid(this.projectUuid);
        this.reload();
      }
    });
  }

  reload(): void {
    if (!this.projectUuid) return;
    this.loading.set(true);
    this.enquiryService
      .listByProject(this.projectUuid, {
        search: this.search,
        status: this.statusFilter,
        sort: this.sort
      })
      .subscribe({
        next: (res) => {
          this.enquiries.set(res.enquiries);
          this.kpis.set(res.kpis);
          this.loading.set(false);
        },
        error: () => this.loading.set(false)
      });
  }

  statusBadgeClass(st: EnquiryStatus): string {
    if (st === 'Converted' || st === 'Site Visited') return 'bg-apple-green/15 text-apple-greenInk';
    if (st === 'Closed') return 'bg-apple-red/10 text-apple-red';
    if (st === 'New') return 'bg-apple-blue/10 text-apple-blue';
    return 'bg-apple-orange/15 text-apple-orangeInk';
  }

  reminderBoxClass(item: Enquiry): string {
    if (item.reminderKind === 'overdue') return 'bg-apple-red/10 text-apple-red font-semibold';
    if (item.reminderKind === 'due-today') return 'bg-apple-orange/15 text-apple-orangeInk font-semibold';
    if (item.reminderKind === 'upcoming') return 'bg-apple-blue/10 text-apple-blue font-medium';
    return 'bg-black/5 text-ink-muted';
  }

  reminderLabel(item: Enquiry): string {
    if (!item.nextFollowUpAt || item.status === 'Converted' || item.status === 'Closed') {
      return 'No follow-up scheduled';
    }
    const formatted = new Date(item.nextFollowUpAt).toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
    if (item.reminderKind === 'overdue') return `Overdue · ${formatted}`;
    if (item.reminderKind === 'due-today') return `Due Today · ${formatted}`;
    return `Remind · ${formatted}`;
  }

  openAddModal(): void {
    this.editingEnquiry.set(null);
    this.modalOpen.set(true);
  }

  openEditModal(item: Enquiry): void {
    this.editingEnquiry.set(item);
    this.modalOpen.set(true);
  }

  saveEnquiry(payload: {
    customerName: string;
    phone: string;
    email: string | null;
    enquiryDate: string;
    interestedUnit: string | null;
    status: EnquiryStatus;
    nextFollowUpAt: string | null;
    notes: string | null;
  }): void {
    const existing = this.editingEnquiry();
    const req$ = existing
      ? this.enquiryService.update(this.projectUuid, existing.uuid, payload)
      : this.enquiryService.create(this.projectUuid, payload);

    req$.subscribe({
      next: () => {
        this.modalOpen.set(false);
        this.reload();
        this.showToast(existing ? 'Enquiry updated' : 'Enquiry & reminder saved');
      },
      error: (err) => this.showToast(err?.error?.error?.message || 'Failed to save enquiry')
    });
  }

  markContacted(item: Enquiry): void {
    this.enquiryService
      .logFollowUp(this.projectUuid, item.uuid, {
        actionType: 'Call',
        markContacted: true,
        notes: 'Marked contacted from Enquiries board'
      })
      .subscribe({
        next: () => {
          this.reload();
          this.showToast(`Marked ${item.customerName} as contacted`);
        }
      });
  }

  snoozeOneDay(item: Enquiry): void {
    this.enquiryService
      .logFollowUp(this.projectUuid, item.uuid, {
        actionType: 'Snooze'
      })
      .subscribe({
        next: () => {
          this.reload();
          this.showToast('Reminder snoozed by 24 hours');
        }
      });
  }

  openHistory(item: Enquiry): void {
    this.enquiryService.getDetail(this.projectUuid, item.uuid).subscribe({
      next: (full) => {
        this.historyEnquiry.set(full);
        this.historyOpen.set(true);
      }
    });
  }

  onFollowUpLogged(payload: {
    actionType: 'Call' | 'Site Visit' | 'Note';
    notes: string;
    markContacted: boolean;
    nextFollowUpAt: string | null;
    nextStatus: EnquiryStatus;
  }): void {
    const target = this.historyEnquiry();
    if (!target) return;
    this.enquiryService.logFollowUp(this.projectUuid, target.uuid, payload).subscribe({
      next: () => {
        this.historyOpen.set(false);
        this.reload();
        this.showToast('Follow-up logged');
      }
    });
  }

  // onSyncCalendar(item: Enquiry): void {
  //   const targetProjectUuid = item.projectUuid || this.projectUuid;
  //   if (!targetProjectUuid || this.syncingCalendarUuid() === item.uuid) return;

  //   this.syncingCalendarUuid.set(item.uuid);
  //   this.enquiryService.syncCalendar(targetProjectUuid, item.uuid).subscribe({
  //     next: (updated) => {
  //       this.enquiries.update((list) =>
  //         list.map((row) => (row.uuid === updated.uuid ? { ...row, ...updated } : row))
  //       );
  //       if (this.historyEnquiry()?.uuid === updated.uuid) {
  //         this.historyEnquiry.update((curr) => (curr ? { ...curr, ...updated } : curr));
  //       }
  //       this.syncingCalendarUuid.set(null);
  //       this.showToast(
  //         updated.googleCalendarEventLink
  //           ? 'Synced to Google Calendar'
  //           : 'No follow-up scheduled to sync'
  //       );
  //     },
  //     error: (err) => {
  //       this.syncingCalendarUuid.set(null);
  //       this.showToast(err?.error?.error?.message || 'Calendar sync failed');
  //     }
  //   });
  // }

  onSyncCalendar(item: Enquiry): void {
  const targetProjectUuid = item.projectUuid || this.projectUuid;
  if (!targetProjectUuid || this.syncingCalendarUuid() === item.uuid) return;

  this.syncingCalendarUuid.set(item.uuid);
  this.enquiryService
    .syncCalendar(targetProjectUuid, item.uuid)
    .pipe(finalize(() => this.syncingCalendarUuid.set(null)))
    .subscribe({
      next: (updated) => {
        if (!updated?.uuid) {
          this.reload();
          this.showToast('Synced to Google Calendar');
          return;
        }
        this.enquiries.update((list) =>
          list.map((row) => (row.uuid === updated.uuid ? { ...row, ...updated } : row))
        );
        if (this.historyEnquiry()?.uuid === updated.uuid) {
          this.historyEnquiry.update((curr) => (curr ? { ...curr, ...updated } : curr));
        }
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

  buildWhatsAppUrl(item: Enquiry): string {
    const digits = (item.phone || '').replace(/\D/g, '');
    const normalizedPhone = digits.length === 10 ? `91${digits}` : digits;
    const projectName = item.projectName || this.projectService.activeProject()?.name;
    const projectLabel = projectName ? ` regarding ${projectName}` : '';
    const unitLabel = item.interestedUnit ? ` (${item.interestedUnit})` : '';
    const message = `Hello ${item.customerName}, thank you for contacting AR Developers${projectLabel}${unitLabel}.`;
    return `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(message)}`;
  }

  deleteEnquiry(item: Enquiry): void {
    if (!window.confirm(`Remove client enquiry for ${item.customerName} (${item.phone})?`)) return;
    this.enquiryService.delete(this.projectUuid, item.uuid).subscribe({
      next: () => {
        this.reload();
        this.showToast('Enquiry deleted');
      }
    });
  }

  private showToast(msg: string): void {
    this.toastMessage.set(msg);
    setTimeout(() => this.toastMessage.set(null), 2800);
  }
}