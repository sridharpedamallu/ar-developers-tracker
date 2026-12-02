import { Component, EventEmitter, Input, Output, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LucideX } from '@lucide/angular';
import { ENQUIRY_STATUSES, Enquiry, EnquiryStatus } from '../../core/models/enquiry.models';

@Component({
  selector: 'app-follow-up-history-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, LucideX],
  template: `
    @if (open && enquiry) {
      <div class="fixed inset-0 z-30 flex items-center justify-center p-4 bg-slate-900/30 backdrop-blur-md"
           (click)="onBackdrop($event)">
        <div class="w-full max-w-[600px] max-h-[92vh] overflow-auto rounded-glass-lg p-7"
             style="background: rgba(255,255,255,.92); box-shadow: 0 30px 72px rgba(15,23,42,.14), inset 0 1px 0 #fff, inset 0 0 0 1px rgba(255,255,255,.78)">
          <div class="flex items-center justify-between mb-4">
            <div>
              <h2 class="text-[19px] font-semibold tracking-tight text-ink">{{ enquiry.customerName }}</h2>
              <p class="text-xs text-ink-muted">{{ enquiry.phone }} · {{ enquiry.interestedUnit || 'General enquiry' }}</p>
            </div>
            <button type="button" (click)="closed.emit()"
                    class="w-7 h-7 rounded-full bg-black/5 hover:bg-black/10 grid place-items-center text-ink-muted">
              <svg lucideX class="w-4 h-4"></svg>
            </button>
          </div>

          @if (canEdit) {
            <form (ngSubmit)="submitNote()" class="rounded-[18px] p-4 bg-white/75 border border-black/5 mb-5 space-y-3">
              <div class="text-xs font-semibold text-ink">Record follow-up activity</div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label class="block text-[11px] font-medium text-ink-muted mb-1">Activity type</label>
                  <select [(ngModel)]="actionType" name="actionType" class="glass-input !py-1.5 !text-xs">
                    <option value="Call">Phone Call</option>
                    <option value="Site Visit">Site Visit</option>
                    <option value="Note">Follow-up Note</option>
                  </select>
                </div>
                <div>
                  <label class="block text-[11px] font-medium text-ink-muted mb-1">Update status</label>
                  <select [(ngModel)]="nextStatus" name="nextStatus" class="glass-input !py-1.5 !text-xs">
                    @for (st of statuses; track st) {
                      <option [value]="st">{{ st }}</option>
                    }
                  </select>
                </div>
                <div class="sm:col-span-2">
                  <label class="block text-[11px] font-medium text-ink-muted mb-1">Next follow-up reminder (optional)</label>
                  <input type="datetime-local" [(ngModel)]="nextFollowUpAt" name="nextFollowUpAt" class="glass-input !py-1.5 !text-xs num">
                </div>
                <div class="sm:col-span-2">
                  <label class="block text-[11px] font-medium text-ink-muted mb-1">Notes *</label>
                  <textarea rows="2" [(ngModel)]="notes" name="notes" required class="glass-input !text-xs"
                            placeholder="Summary of call or site visit…"></textarea>
                </div>
              </div>
              <div class="flex justify-end">
                <button type="submit" [disabled]="!notes.trim() || saving()" class="pill-btn-primary !py-1.5 !px-3.5 !text-xs">
                  {{ saving() ? 'Logging…' : 'Log follow-up' }}
                </button>
              </div>
            </form>
          }

          <div class="text-xs font-semibold text-ink-soft mb-2.5">Follow-up history</div>
          <div class="space-y-2.5 max-h-[280px] overflow-auto pr-1">
            @for (item of enquiry.followUps ?? []; track item.uuid) {
              <div class="rounded-[14px] p-3 bg-white/70 border border-black/5 text-xs">
                <div class="flex items-center justify-between gap-2 mb-1">
                  <span class="px-2 py-0.5 rounded-full font-semibold text-[11px] bg-apple-blue/10 text-apple-blue">
                    {{ item.actionType }}
                  </span>
                  <span class="text-[11px] text-ink-muted num">
                    {{ item.createdAt | date:'d MMM y, h:mm a' }} · {{ item.createdByName }}
                  </span>
                </div>
                <p class="text-ink-soft leading-relaxed">{{ item.notes || '—' }}</p>
                @if (item.scheduledNextAt) {
                  <div class="text-[11px] text-apple-blue mt-1 num">
                    ⏰ Next reminder: {{ item.scheduledNextAt | date:'d MMM y, h:mm a' }}
                  </div>
                }
              </div>
            } @empty {
              <div class="text-xs text-ink-muted py-4 text-center">No follow-up history entries yet.</div>
            }
          </div>
        </div>
      </div>
    }
  `
})
export class FollowUpHistoryModalComponent {
  @Input() open = false;
  @Input() canEdit = false;
  @Input() enquiry: Enquiry | null = null;
  @Output() closed = new EventEmitter<void>();
  @Output() logged = new EventEmitter<{
    actionType: 'Call' | 'Site Visit' | 'Note';
    notes: string;
    markContacted: boolean;
    nextFollowUpAt: string | null;
    nextStatus: EnquiryStatus;
  }>();

  readonly statuses = ENQUIRY_STATUSES;
  readonly saving = signal(false);

  actionType: 'Call' | 'Site Visit' | 'Note' = 'Call';
  nextStatus: EnquiryStatus = 'Follow-up Scheduled';
  nextFollowUpAt = '';
  notes = '';

  ngOnChanges(): void {
    this.saving.set(false);
    this.notes = '';
    this.nextFollowUpAt = '';
    if (this.enquiry) {
      this.nextStatus = this.enquiry.status;
    }
  }

  onBackdrop(ev: MouseEvent): void {
    if (ev.target === ev.currentTarget) this.closed.emit();
  }

  submitNote(): void {
    if (!this.notes.trim()) return;
    this.saving.set(true);
    this.logged.emit({
      actionType: this.actionType,
      notes: this.notes.trim(),
      markContacted: true,
      nextFollowUpAt: this.nextFollowUpAt ? new Date(this.nextFollowUpAt).toISOString() : null,
      nextStatus: this.nextStatus
    });
  }
}