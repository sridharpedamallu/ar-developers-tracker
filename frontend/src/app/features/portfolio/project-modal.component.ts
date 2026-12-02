import { Component, EventEmitter, Input, OnChanges, Output, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { LucideX } from '@lucide/angular';
import { Project, ProjectStatus, ProjectUpsertPayload } from '../../core/models/project.models';

@Component({
  selector: 'app-project-modal',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, LucideX],
  template: `
    @if (open) {
      <div class="fixed inset-0 z-30 flex items-center justify-center p-4 bg-slate-900/30 backdrop-blur-md"
           (click)="onBackdrop($event)">
        <div class="w-full max-w-[560px] max-h-[92vh] overflow-auto rounded-glass-lg p-7"
             style="background: rgba(255,255,255,.92); box-shadow: 0 30px 72px rgba(15,23,42,.14), inset 0 1px 0 #fff, inset 0 0 0 1px rgba(255,255,255,.78)">
          <div class="flex items-center justify-between mb-5">
            <h2 class="text-[19px] font-semibold tracking-tight text-ink">
              {{ project ? 'Edit project details' : 'New project' }}
            </h2>
            <button type="button" (click)="closed.emit()"
                    class="w-7 h-7 rounded-full bg-black/5 hover:bg-black/10 grid place-items-center text-ink-muted">
              <svg lucideX class="w-4 h-4"></svg>
            </button>
          </div>

          <form [formGroup]="form" (ngSubmit)="submit()" class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div class="sm:col-span-2">
              <label class="block text-xs font-medium text-ink-soft mb-1">Project name *</label>
              <input formControlName="name" class="glass-input" placeholder="e.g. AR Capital">
            </div>

            <div>
              <label class="block text-xs font-medium text-ink-soft mb-1">Project code</label>
              <input formControlName="code" class="glass-input uppercase" placeholder="Auto-generated e.g. ARD-003">
            </div>

            <div>
              <label class="block text-xs font-medium text-ink-soft mb-1">Phase</label>
              <input formControlName="phase" class="glass-input" placeholder="e.g. Phase 1">
            </div>

            <div class="sm:col-span-2">
              <label class="block text-xs font-medium text-ink-soft mb-1">Site location / description</label>
              <input formControlName="location" class="glass-input" placeholder="e.g. Guntur — Phase 1">
            </div>

            <div>
              <label class="block text-xs font-medium text-ink-soft mb-1">Project status</label>
              <select formControlName="status" class="glass-input">
                <option value="Upcoming">Upcoming</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
              </select>
            </div>

            <div>
              <label class="block text-xs font-medium text-ink-soft mb-1">Monthly budget (₹)</label>
              <input type="number" min="0" step="0.01" formControlName="monthlyBudget" class="glass-input num" placeholder="Optional">
            </div>

            <div>
              <label class="block text-xs font-medium text-ink-soft mb-1">Start date</label>
              <input type="date" formControlName="startDate" class="glass-input num">
            </div>

            <div>
              <label class="block text-xs font-medium text-ink-soft mb-1">Expected completion</label>
              <input type="date" formControlName="expectedCompletionDate" class="glass-input num">
            </div>

            <div class="sm:col-span-2">
              <label class="block text-xs font-medium text-ink-soft mb-1">Notes</label>
              <textarea rows="2" formControlName="notes" class="glass-input" placeholder="Scope, permits, or milestone remarks…"></textarea>
            </div>

            <div class="sm:col-span-2 flex justify-end gap-2 mt-3">
              <button type="button" (click)="closed.emit()" class="pill-btn">Cancel</button>
              <button type="submit" [disabled]="form.invalid || saving()" class="pill-btn-primary">
                {{ saving() ? 'Saving…' : 'Save project' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }
  `
})
export class ProjectModalComponent implements OnChanges {
  private readonly fb = inject(FormBuilder);

  @Input() open = false;
  @Input() project: Project | null = null;
  @Output() closed = new EventEmitter<void>();
  @Output() saved = new EventEmitter<ProjectUpsertPayload>();

  readonly saving = signal(false);

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    code: [''],
    phase: [''],
    location: [''],
    status: ['In Progress' as ProjectStatus],
    monthlyBudget: [null as number | null],
    startDate: [''],
    expectedCompletionDate: [''],
    notes: ['']
  });

  ngOnChanges(): void {
    this.saving.set(false);
    if (this.project) {
      this.form.patchValue({
        name: this.project.name,
        code: this.project.code,
        phase: this.project.phase ?? '',
        location: this.project.location ?? '',
        status: this.project.status,
        monthlyBudget: this.project.monthlyBudget || null,
        startDate: this.project.startDate ?? '',
        expectedCompletionDate: this.project.expectedCompletionDate ?? '',
        notes: this.project.notes ?? ''
      });
    } else {
      this.form.reset({
        name: '',
        code: '',
        phase: '',
        location: '',
        status: 'In Progress',
        monthlyBudget: null,
        startDate: '',
        expectedCompletionDate: '',
        notes: ''
      });
    }
  }

  onBackdrop(ev: MouseEvent): void {
    if (ev.target === ev.currentTarget) {
      this.closed.emit();
    }
  }

  submit(): void {
    if (this.form.invalid) return;
    this.saving.set(true);
    const v = this.form.getRawValue();
    this.saved.emit({
      name: v.name.trim(),
      code: v.code.trim() || undefined,
      phase: v.phase.trim() || null,
      location: v.location.trim() || null,
      status: v.status,
      monthlyBudget: v.monthlyBudget !== null && v.monthlyBudget >= 0 ? Number(v.monthlyBudget) : undefined,
      startDate: v.startDate || null,
      expectedCompletionDate: v.expectedCompletionDate || null,
      notes: v.notes.trim() || null
    });
  }
}