import { Component, EventEmitter, Input, OnChanges, Output, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { LucideX } from '@lucide/angular';
import { ENQUIRY_STATUSES, Enquiry, EnquiryStatus } from '../../core/models/enquiry.models';

@Component({
  selector: 'app-enquiry-modal',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, LucideX],
  template: `
    @if (open) {
      <div class="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4 sm:p-6 bg-slate-900/35 backdrop-blur-md"
           (click)="onBackdrop($event)">
        <div class="relative my-auto w-full max-w-[580px] max-h-[90vh] overflow-y-auto rounded-glass-lg p-7"
             style="background: rgba(255,255,255,.94); box-shadow: 0 30px 72px rgba(15,23,42,.16), inset 0 1px 0 #fff, inset 0 0 0 1px rgba(255,255,255,.78)">
          <div class="flex items-center justify-between mb-5">
            <h2 class="text-[19px] font-semibold tracking-tight text-ink">
              {{ enquiry ? 'Edit enquiry & follow-up reminder' : 'New enquiry · ' + projectName }}
            </h2>
            <button type="button" (click)="closed.emit()"
                    class="w-7 h-7 rounded-full bg-black/5 hover:bg-black/10 grid place-items-center text-ink-muted">
              <svg lucideX class="w-4 h-4"></svg>
            </button>
          </div>

          <form [formGroup]="form" (ngSubmit)="submit()" class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label class="block text-xs font-medium text-ink-soft mb-1">Client name *</label>
              <input formControlName="customerName" class="glass-input" placeholder="e.g. Rajesh Sharma">
            </div>

            <div>
              <label class="block text-xs font-medium text-ink-soft mb-1">Phone number *</label>
              <input type="tel" formControlName="phone" class="glass-input" placeholder="e.g. +91 98480 12345">
            </div>

            <div>
              <label class="block text-xs font-medium text-ink-soft mb-1">Email (optional)</label>
              <input type="email" formControlName="email" class="glass-input" placeholder="client@example.com">
            </div>

            <div>
              <label class="block text-xs font-medium text-ink-soft mb-1">Enquiry date</label>
              <input type="date" formControlName="enquiryDate" class="glass-input num">
            </div>

            <div>
              <label class="block text-xs font-medium text-ink-soft mb-1">Unit / Plot interest</label>
              <input formControlName="interestedUnit" class="glass-input" placeholder="e.g. 3 BHK East Facing, Plot 14">
            </div>

            <div>
              <label class="block text-xs font-medium text-ink-soft mb-1">Enquiry status</label>
              <select formControlName="status" class="glass-input">
                @for (st of statuses; track st) {
                  <option [value]="st">{{ st }}</option>
                }
              </select>
            </div>

            <div class="sm:col-span-2">
              <label class="block text-xs font-medium text-ink-soft mb-1">
                Set follow-up reminder (date & time to contact again)
              </label>
              <input type="datetime-local" formControlName="nextFollowUpAt" class="glass-input num">
              <div class="flex flex-wrap gap-1.5 mt-2">
                <button type="button" (click)="applyPreset('2h')"
                        class="rounded-full px-2.5 py-1 text-[11.5px] font-medium bg-apple-blue/10 text-apple-blue hover:bg-apple-blue hover:text-white transition">
                  +2 Hours
                </button>
                <button type="button" (click)="applyPreset('tomorrow')"
                        class="rounded-full px-2.5 py-1 text-[11.5px] font-medium bg-apple-blue/10 text-apple-blue hover:bg-apple-blue hover:text-white transition">
                  Tomorrow 10:00 AM
                </button>
                <button type="button" (click)="applyPreset('3d')"
                        class="rounded-full px-2.5 py-1 text-[11.5px] font-medium bg-apple-blue/10 text-apple-blue hover:bg-apple-blue hover:text-white transition">
                  +3 Days
                </button>
                <button type="button" (click)="applyPreset('7d')"
                        class="rounded-full px-2.5 py-1 text-[11.5px] font-medium bg-apple-blue/10 text-apple-blue hover:bg-apple-blue hover:text-white transition">
                  +1 Week
                </button>
                <button type="button" (click)="applyPreset('clear')"
                        class="rounded-full px-2.5 py-1 text-[11.5px] font-medium bg-black/5 text-ink-muted hover:bg-black/10 transition">
                  Clear
                </button>
              </div>
              <p class="text-[11.5px] text-ink-muted mt-1">
                Reminders appear in the portfolio alert banner, workspace Enquiries badge, and Google Calendar.
              </p>
              @if (enquiry?.googleCalendarEventLink) {
                <a [href]="enquiry!.googleCalendarEventLink"
                   target="_blank"
                   rel="noopener noreferrer"
                   class="inline-flex items-center gap-1 mt-1.5 text-[11.5px] font-semibold text-apple-blue hover:underline">
                  View scheduled event in Google Calendar ↗
                </a>
              }
            </div>

            <div class="sm:col-span-2">
              <label class="block text-xs font-medium text-ink-soft mb-1">Discussion notes & budget preference</label>
              <textarea rows="2" formControlName="notes" class="glass-input"
                        placeholder="Client requirements, budget range, site visit feedback…"></textarea>
            </div>

            <div class="sm:col-span-2 flex justify-end gap-2 mt-3">
              <button type="button" (click)="closed.emit()" class="pill-btn">Cancel</button>
              <button type="submit" [disabled]="form.invalid || saving()" class="pill-btn-primary">
                {{ saving() ? 'Saving…' : 'Save enquiry & reminder' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }
  `
})
export class EnquiryModalComponent implements OnChanges {
  private readonly fb = inject(FormBuilder);

  @Input() open = false;
  @Input() projectName = '';
  @Input() enquiry: Enquiry | null = null;
  @Output() closed = new EventEmitter<void>();
  @Output() saved = new EventEmitter<{
    customerName: string;
    phone: string;
    email: string | null;
    enquiryDate: string;
    interestedUnit: string | null;
    status: EnquiryStatus;
    nextFollowUpAt: string | null;
    notes: string | null;
  }>();

  readonly statuses = ENQUIRY_STATUSES;
  readonly saving = signal(false);

  readonly form = this.fb.nonNullable.group({
    customerName: ['', [Validators.required, Validators.minLength(2)]],
    phone: ['', [Validators.required, Validators.minLength(5)]],
    email: [''],
    enquiryDate: [new Date().toISOString().slice(0, 10)],
    interestedUnit: [''],
    status: ['Follow-up Scheduled' as EnquiryStatus],
    nextFollowUpAt: [''],
    notes: ['']
  });

  ngOnChanges(): void {
    this.saving.set(false);
    if (this.enquiry) {
      this.form.patchValue({
        customerName: this.enquiry.customerName,
        phone: this.enquiry.phone,
        email: this.enquiry.email ?? '',
        enquiryDate: this.enquiry.enquiryDate,
        interestedUnit: this.enquiry.interestedUnit ?? '',
        status: this.enquiry.status,
        nextFollowUpAt: this.enquiry.nextFollowUpAt ? this.toLocalInput(this.enquiry.nextFollowUpAt) : '',
        notes: this.enquiry.notes ?? ''
      });
    } else {
      this.form.reset({
        customerName: '',
        phone: '',
        email: '',
        enquiryDate: new Date().toISOString().slice(0, 10),
        interestedUnit: '',
        status: 'Follow-up Scheduled',
        nextFollowUpAt: '',
        notes: ''
      });
    }
  }

  private toLocalInput(iso: string): string {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  applyPreset(preset: '2h' | 'tomorrow' | '3d' | '7d' | 'clear'): void {
    if (preset === 'clear') {
      this.form.patchValue({ nextFollowUpAt: '' });
      return;
    }
    const d = new Date();
    if (preset === '2h') d.setHours(d.getHours() + 2);
    if (preset === 'tomorrow') {
      d.setDate(d.getDate() + 1);
      d.setHours(10, 0, 0, 0);
    }
    if (preset === '3d') {
      d.setDate(d.getDate() + 3);
      d.setHours(10, 30, 0, 0);
    }
    if (preset === '7d') {
      d.setDate(d.getDate() + 7);
      d.setHours(10, 30, 0, 0);
    }
    const currentStatus = this.form.controls.status.value;
    this.form.patchValue({
      nextFollowUpAt: this.toLocalInput(d.toISOString()),
      status: currentStatus === 'New' ? 'Follow-up Scheduled' : currentStatus
    });
  }

  onBackdrop(ev: MouseEvent): void {
    if (ev.target === ev.currentTarget) this.closed.emit();
  }

  submit(): void {
    if (this.form.invalid) return;
    this.saving.set(true);
    const v = this.form.getRawValue();
    this.saved.emit({
      customerName: v.customerName.trim(),
      phone: v.phone.trim(),
      email: v.email.trim() || null,
      enquiryDate: v.enquiryDate || new Date().toISOString().slice(0, 10),
      interestedUnit: v.interestedUnit.trim() || null,
      status: v.status,
      nextFollowUpAt: v.nextFollowUpAt ? new Date(v.nextFollowUpAt).toISOString() : null,
      notes: v.notes.trim() || null
    });
  }
}