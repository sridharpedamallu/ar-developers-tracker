import { Component, EventEmitter, Input, OnChanges, Output, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { LucideX } from '@lucide/angular';
import { EXPENSE_CATEGORIES, ExpenseCategory } from '../../core/models/project.models';
import { Expense, ExpenseAttachment, MATERIAL_UNITS, PAYMENT_MODES, PaymentMode, PaymentStatus, PAYMENT_STATUSES } from '../../core/models/expense.models';
import { VendorService } from '../../core/services/vendor.service';

@Component({
  selector: 'app-expense-modal',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, LucideX],
  template: `
    @if (open) {
      <div class="fixed inset-0 z-30 flex items-center justify-center p-4 bg-slate-900/30 backdrop-blur-md"
           (click)="onBackdrop($event)">
        <div class="w-full max-w-[680px] max-h-[92vh] overflow-auto rounded-glass-lg p-7"
             style="background: rgba(255,255,255,.92); box-shadow: 0 30px 72px rgba(15,23,42,.14), inset 0 1px 0 #fff, inset 0 0 0 1px rgba(255,255,255,.78)">
          <div class="flex items-center justify-between mb-5">
            <h2 class="text-[19px] font-semibold tracking-tight text-ink">
              {{ expense ? 'Edit expense' : 'Add expense · ' + projectName }}
            </h2>
            <button type="button" (click)="closed.emit()"
                    class="w-7 h-7 rounded-full bg-black/5 hover:bg-black/10 grid place-items-center text-ink-muted">
              <svg lucideX class="w-4 h-4"></svg>
            </button>
          </div>

          <form [formGroup]="form" (ngSubmit)="submit()" class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label class="block text-xs font-medium text-ink-soft mb-1">Date *</label>
              <input type="date" formControlName="expenseDate" class="glass-input num">
            </div>

            <div>
              <label class="block text-xs font-medium text-ink-soft mb-1">Category *</label>
              <select formControlName="category" (change)="onCategoryChange()" class="glass-input">
                @for (cat of categories; track cat) {
                  <option [value]="cat">{{ cat }}</option>
                }
              </select>
            </div>

            <div class="sm:col-span-2">
              <label class="block text-xs font-medium text-ink-soft mb-1">Purpose *</label>
              <input formControlName="purpose" class="glass-input" placeholder="e.g. 50 bags of cement for slab work">
            </div>

            <!-- Unified Material Purchase Details (shown when Category = Material Purchase) -->
            @if (form.controls.category.value === 'Material Purchase') {
              <div class="sm:col-span-2 rounded-[16px] p-3.5 bg-apple-blue/5 border border-apple-blue/20 grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div class="sm:col-span-3 flex items-center justify-between">
                  <span class="text-xs font-semibold text-apple-blue">Material Purchase Breakdown</span>
                  <label class="inline-flex items-center gap-1.5 text-[11.5px] text-ink-muted cursor-pointer">
                    <input type="checkbox" formControlName="isTotalOverridden" (change)="recalcMaterialTotal()">
                    <span>Manual total override</span>
                  </label>
                </div>

                <div>
                  <label class="block text-[11.5px] font-medium text-ink-soft mb-1">Quantity *</label>
                  <input type="number" min="0.001" step="0.001" formControlName="quantity" (input)="recalcMaterialTotal()" class="glass-input num" placeholder="e.g. 50">
                </div>

                <div>
                  <label class="block text-[11.5px] font-medium text-ink-soft mb-1">Unit *</label>
                  <select formControlName="unit" class="glass-input">
                    @for (u of materialUnits; track u) {
                      <option [value]="u">{{ u }}</option>
                    }
                  </select>
                </div>

                <div>
                  <label class="block text-[11.5px] font-medium text-ink-soft mb-1">Unit rate (₹) *</label>
                  <input type="number" min="0" step="0.01" formControlName="unitRate" (input)="recalcMaterialTotal()" class="glass-input num" placeholder="0.00">
                </div>
              </div>
            }

            <div>
              <label class="block text-xs font-medium text-ink-soft mb-1">Amount (₹) *</label>
              <input type="number" min="0.01" step="0.01" formControlName="amount"
                     [readonly]="isAutoCalculatedMaterial()"
                     class="glass-input num" placeholder="0.00">
            </div>

            <div>
              <label class="block text-xs font-medium text-ink-soft mb-1">Mode of payment *</label>
              <select formControlName="paymentMode" class="glass-input">
                @for (m of paymentModes; track m) {
                  <option [value]="m">{{ m }}</option>
                }
              </select>
            </div>

            <div>
              <label class="block text-xs font-medium text-ink-soft mb-1">Vendor / paid to</label>
              <input formControlName="vendorName" class="glass-input" placeholder="Supplier or contractor">
            </div>

            <div>
              <label class="block text-xs font-medium text-ink-soft mb-1">Payment status</label>
              <select formControlName="paymentStatus" class="glass-input">
                @for (st of paymentStatuses; track st) {
                  <option [value]="st">{{ st }}</option>
                }
              </select>
            </div>

            <div class="sm:col-span-2">
              <label class="block text-xs font-medium text-ink-soft mb-1">Remarks</label>
              <textarea rows="2" formControlName="remarks" class="glass-input" placeholder="Bill number, site section, or notes…"></textarea>
            </div>

            <div class="sm:col-span-2">
              <label class="block text-xs font-medium text-ink-soft mb-1">Attachments (images or PDF bills, max 25 MB each)</label>
              <div class="p-3.5 rounded-[14px] border border-dashed border-apple-blue/35 bg-apple-blue/5">
                <input type="file" accept="image/*,.pdf,application/pdf" multiple (change)="onFilesSelected($event)" class="text-xs">
                <div class="text-[11.5px] text-ink-muted mt-1">Attach JPG, PNG, WEBP, or PDF bills.</div>

                @if (existingAttachments().length > 0 || queuedFiles().length > 0) {
                  <div class="flex flex-wrap gap-1.5 mt-2.5">
                    @for (att of existingAttachments(); track att.uuid) {
                      <span class="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11.5px] font-medium text-apple-blue bg-apple-blue/10">
                        <span>{{ att.originalName }}</span>
                        <button type="button" (click)="removeExistingAttachment.emit(att.uuid)" class="hover:text-apple-red font-bold px-0.5">×</button>
                      </span>
                    }
                    @for (f of queuedFiles(); track $index) {
                      <span class="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11.5px] font-medium text-apple-greenInk bg-apple-green/15">
                        <span>+ {{ f.name }}</span>
                        <button type="button" (click)="removeQueuedFile($index)" class="hover:text-apple-red font-bold px-0.5">×</button>
                      </span>
                    }
                  </div>
                }
              </div>
            </div>

            <div class="sm:col-span-2 flex justify-end gap-2 mt-3">
              <button type="button" (click)="closed.emit()" class="pill-btn">Cancel</button>
              <button type="submit" [disabled]="form.invalid || saving()" class="pill-btn-primary">
                {{ saving() ? 'Saving…' : 'Save expense' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }
  `
})
export class ExpenseModalComponent implements OnChanges {
  private readonly fb = inject(FormBuilder);
  readonly vendorService = inject(VendorService)

  @Input() open = false;
  @Input() projectName = '';
  @Input() expense: Expense | null = null;
  @Output() closed = new EventEmitter<void>();
  @Output() saved = new EventEmitter<FormData>();
  @Output() removeExistingAttachment = new EventEmitter<string>();

  readonly categories = EXPENSE_CATEGORIES;
  readonly paymentModes = PAYMENT_MODES;
  readonly paymentStatuses = PAYMENT_STATUSES;
  readonly materialUnits = MATERIAL_UNITS;

  readonly saving = signal(false);
  readonly existingAttachments = signal<ExpenseAttachment[]>([]);
  readonly queuedFiles = signal<File[]>([]);

  readonly form = this.fb.nonNullable.group({
    expenseDate: [new Date().toISOString().slice(0, 10), [Validators.required]],
    category: ['Material Purchase' as ExpenseCategory, [Validators.required]],
    purpose: ['', [Validators.required]],
    amount: [null as number | null, [Validators.required, Validators.min(0.01)]],
    paymentMode: ['UPI' as PaymentMode, [Validators.required]],
    vendorName: [''],
    paymentStatus: ['Paid' as PaymentStatus],
    remarks: [''],
    quantity: [null as number | null],
    unit: ['Bags'],
    unitRate: [null as number | null],
    isTotalOverridden: [false]
  });

  ngOnChanges(): void {
    this.saving.set(false);
    this.queuedFiles.set([]);
    this.vendorService.list().subscribe();
    if (this.expense) {
      this.existingAttachments.set([...this.expense.attachments]);
      this.form.patchValue({
        expenseDate: this.expense.expenseDate,
        category: this.expense.category,
        purpose: this.expense.purpose,
        amount: this.expense.amount,
        paymentMode: this.expense.paymentMode,
        vendorName: this.expense.vendorName ?? '',
        paymentStatus: this.expense.paymentStatus,
        remarks: this.expense.remarks ?? '',
        quantity: this.expense.quantity,
        unit: this.expense.unit ?? 'Bags',
        unitRate: this.expense.unitRate,
        isTotalOverridden: this.expense.isTotalOverridden
      });
    } else {
      this.existingAttachments.set([]);
      this.form.reset({
        expenseDate: new Date().toISOString().slice(0, 10),
        category: 'Material Purchase',
        purpose: '',
        amount: null,
        paymentMode: 'UPI',
        vendorName: '',
        paymentStatus: 'Paid',
        remarks: '',
        quantity: null,
        unit: 'Bags',
        unitRate: null,
        isTotalOverridden: false
      });
    }
  }

  isAutoCalculatedMaterial(): boolean {
    const v = this.form.getRawValue();
    return v.category === 'Material Purchase' && !v.isTotalOverridden && Boolean(v.quantity && v.unitRate !== null);
  }

  onCategoryChange(): void {
    this.recalcMaterialTotal();
  }

  recalcMaterialTotal(): void {
    const v = this.form.getRawValue();
    if (v.category === 'Material Purchase' && !v.isTotalOverridden && v.quantity && v.unitRate !== null) {
      const calc = Math.round(Number(v.quantity) * Number(v.unitRate) * 100) / 100;
      this.form.patchValue({ amount: calc }, { emitEvent: false });
    }
  }

  onFilesSelected(ev: Event): void {
    const input = ev.target as HTMLInputElement;
    if (!input.files?.length) return;
    this.queuedFiles.update((prev) => [...prev, ...Array.from(input.files!)]);
    input.value = '';
  }

  removeQueuedFile(index: number): void {
    this.queuedFiles.update((prev) => prev.filter((_, i) => i !== index));
  }

  onBackdrop(ev: MouseEvent): void {
    if (ev.target === ev.currentTarget) this.closed.emit();
  }

  submit(): void {
    if (this.form.invalid) return;
    this.saving.set(true);
    const v = this.form.getRawValue();
    const fd = new FormData();
    fd.append('expenseDate', v.expenseDate);
    fd.append('category', v.category);
    fd.append('purpose', v.purpose.trim());
    fd.append('amount', String(v.amount));
    fd.append('paymentMode', v.paymentMode);
    fd.append('paymentStatus', v.paymentStatus);
    if (v.vendorName.trim()) fd.append('vendorName', v.vendorName.trim());
    if (v.remarks.trim()) fd.append('remarks', v.remarks.trim());

    if (v.category === 'Material Purchase') {
      fd.append('materialName', v.purpose.trim());
      if (v.quantity) fd.append('quantity', String(v.quantity));
      if (v.unit) fd.append('unit', v.unit);
      if (v.unitRate !== null) fd.append('unitRate', String(v.unitRate));
      fd.append('isTotalOverridden', String(v.isTotalOverridden));
    }

    for (const file of this.queuedFiles()) {
      fd.append('attachments', file);
    }
    this.saved.emit(fd);
  }
}