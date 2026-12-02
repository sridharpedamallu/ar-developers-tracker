import { Component, EventEmitter, Input, OnChanges, Output, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { LucideX } from '@lucide/angular';
import { ProjectResource, RESOURCE_CATEGORIES, ResourceCategory } from '../../core/services/resource.service';

@Component({
  selector: 'app-resource-modal',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, LucideX],
  template: `
    @if (open) {
      <div class="fixed inset-0 z-30 flex items-center justify-center p-4 bg-slate-900/30 backdrop-blur-md"
           (click)="onBackdrop($event)">
        <div class="w-full max-w-[580px] max-h-[92vh] overflow-auto rounded-glass-lg p-7"
             style="background: rgba(255,255,255,.92); box-shadow: 0 30px 72px rgba(15,23,42,.14), inset 0 1px 0 #fff, inset 0 0 0 1px rgba(255,255,255,.78)">
          <div class="flex items-center justify-between mb-5">
            <h2 class="text-[19px] font-semibold tracking-tight text-ink">
              {{ resource ? 'Edit project resource' : 'Upload resource · ' + projectName }}
            </h2>
            <button type="button" (click)="closed.emit()"
                    class="w-7 h-7 rounded-full bg-black/5 hover:bg-black/10 grid place-items-center text-ink-muted">
              <svg lucideX class="w-4 h-4"></svg>
            </button>
          </div>

          <form [formGroup]="form" (ngSubmit)="submit()" class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div class="sm:col-span-2">
              <label class="block text-xs font-medium text-ink-soft mb-1">Document title *</label>
              <input formControlName="title" class="glass-input"
                     placeholder="e.g. Ground & First Floor Architectural Plan — East Facing">
            </div>

            <div>
              <label class="block text-xs font-medium text-ink-soft mb-1">Document type *</label>
              <select formControlName="category" class="glass-input">
                @for (cat of categories; track cat) {
                  <option [value]="cat">{{ cat }}</option>
                }
              </select>
            </div>

            <div>
              <label class="block text-xs font-medium text-ink-soft mb-1">Date *</label>
              <input type="date" formControlName="documentDate" class="glass-input num">
            </div>

            <div class="sm:col-span-2">
              <label class="block text-xs font-medium text-ink-soft mb-1">Version / Reference number</label>
              <input formControlName="versionRef" class="glass-input"
                     placeholder="e.g. Rev 02 · Sheet A-101 or Municipal Permit #409">
            </div>

            <div class="sm:col-span-2">
              <label class="block text-xs font-medium text-ink-soft mb-1">
                {{ resource ? 'Replace file (optional)' : 'Document / Plan file *' }}
              </label>
              <div class="p-3.5 rounded-[14px] border border-dashed border-apple-blue/35 bg-apple-blue/5">
                <input type="file"
                       accept=".pdf,.png,.jpg,.jpeg,.webp,.gif,.svg,.dwg,.dxf,.doc,.docx,.xls,.xlsx,.csv,.zip,image/*,application/pdf"
                       (change)="onFilePicked($event)"
                       class="text-xs">
                <div class="text-[11.5px] text-ink-muted mt-1">
                  Supports PDF, PNG, JPG, WEBP, DWG/DXF CAD drawings, Word, Excel, or ZIP archives (max 25 MB).
                </div>
                @if (resource && !pickedFile()) {
                  <div class="mt-2">
                    <span class="inline-flex items-center px-2.5 py-1 rounded-full text-[11.5px] font-medium bg-apple-blue/10 text-apple-blue">
                      Current: {{ resource.originalName }}
                    </span>
                  </div>
                }
                @if (pickedFile(); as f) {
                  <div class="mt-2">
                    <span class="inline-flex items-center px-2.5 py-1 rounded-full text-[11.5px] font-medium bg-apple-green/15 text-apple-greenInk">
                      Selected: {{ f.name }}
                    </span>
                  </div>
                }
              </div>
            </div>

            <div class="sm:col-span-2">
              <label class="block text-xs font-medium text-ink-soft mb-1">Notes & specifications</label>
              <textarea rows="2" formControlName="notes" class="glass-input"
                        placeholder="Architect details, plot dimensions, approval validity, or revision remarks…"></textarea>
            </div>

            <div class="sm:col-span-2 flex justify-end gap-2 mt-3">
              <button type="button" (click)="closed.emit()" class="pill-btn">Cancel</button>
              <button type="submit" [disabled]="form.invalid || (!resource && !pickedFile()) || saving()"
                      class="pill-btn-primary">
                {{ saving() ? 'Uploading…' : 'Save resource' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }
  `
})
export class ResourceModalComponent implements OnChanges {
  private readonly fb = inject(FormBuilder);

  @Input() open = false;
  @Input() projectName = '';
  @Input() resource: ProjectResource | null = null;
  @Output() closed = new EventEmitter<void>();
  @Output() saved = new EventEmitter<FormData>();

  readonly categories = RESOURCE_CATEGORIES;
  readonly saving = signal(false);
  readonly pickedFile = signal<File | null>(null);

  readonly form = this.fb.nonNullable.group({
    title: ['', [Validators.required, Validators.minLength(2)]],
    category: ['House Plan / Architectural' as ResourceCategory, [Validators.required]],
    documentDate: [new Date().toISOString().slice(0, 10), [Validators.required]],
    versionRef: [''],
    notes: ['']
  });

  ngOnChanges(): void {
    this.saving.set(false);
    this.pickedFile.set(null);
    if (this.resource) {
      this.form.patchValue({
        title: this.resource.title,
        category: this.resource.category,
        documentDate: this.resource.documentDate,
        versionRef: this.resource.versionRef ?? '',
        notes: this.resource.notes ?? ''
      });
    } else {
      this.form.reset({
        title: '',
        category: 'House Plan / Architectural',
        documentDate: new Date().toISOString().slice(0, 10),
        versionRef: '',
        notes: ''
      });
    }
  }

  onFilePicked(ev: Event): void {
    const f = (ev.target as HTMLInputElement).files?.[0] ?? null;
    this.pickedFile.set(f);
  }

  onBackdrop(ev: MouseEvent): void {
    if (ev.target === ev.currentTarget) this.closed.emit();
  }

  submit(): void {
    if (this.form.invalid || (!this.resource && !this.pickedFile())) return;
    this.saving.set(true);
    const v = this.form.getRawValue();
    const fd = new FormData();
    fd.append('title', v.title.trim());
    fd.append('category', v.category);
    fd.append('documentDate', v.documentDate);
    if (v.versionRef.trim()) fd.append('versionRef', v.versionRef.trim());
    if (v.notes.trim()) fd.append('notes', v.notes.trim());
    if (this.pickedFile()) fd.append('file', this.pickedFile()!);
    this.saved.emit(fd);
  }
}