import { Component, EventEmitter, Input, OnChanges, Output, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { LucideX } from '@lucide/angular';
import { MATERIAL_UNITS, PAYMENT_MODES, PAYMENT_STATUSES, PaymentMode, PaymentStatus } from '../../core/models/expense.models';
import { MaterialRecord } from '../../core/services/material.service';
import { VendorService } from '../../core/services/vendor.service';

@Component({
  selector: 'app-material-modal',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, LucideX],
  template: `
    @if (open) {
      <div class="fixed inset-0 z-30 flex items-center justify-center p-4 bg-slate-900/30 backdrop-blur-md"
           (click)="onBackdrop($event)">
        <div class="w-full max-w-[620px] max-h-[92vh] overflow-auto rounded-glass-lg p-7"
             style="background: rgba(255,255,255,.92); box-shadow: 0 30px 72px rgba(15,23,42,.14), inset 0 1px 0 #fff, inset 0 0 0 1px rgba(255,255,255,.78)">
          <div class="flex items-center justify-between mb-5">
            <h2 class="text-[19px] font-semibold tracking-tight text-ink">
              {{ material ? 'Edit material entry' : 'Add material · ' + projectName }}
            </h2>
            <button type="button" (click)="closed.emit()"
                    class="w-7 h-7 rounded-full bg-black/5 hover:bg-black/10 grid place-items-center text-ink-muted">
              <svg lucideX class="w-4 h-4"></svg>
            </button>
          </div>

          <form [formGroup]="form" (ngSubmit)="submit()" class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label class="block text-xs font-medium text-ink-soft mb-1">Date *</label>
              <input type="date" formControlName="purchaseDate" class="glass-input num">
            </div>

            <div>
              <label class="block text-xs font-medium text-ink-soft mb-1">Material name *</label>
              <input formControlName="materialName" class="glass-input" placeholder="e.g. Cement, TMT steel">
            </div>

            <div>
              <label class="block text-xs font-medium text-ink-soft mb-1">Quantity *</label>
              <input type="number" min="0.001" step="0.001" formControlName="quantity" (input)="recalcTotal()" class="glass-input num">
            </div>

            <div>
              <label class="block text-xs font-medium text-ink-soft mb-1">Unit *</label>
              <select formControlName="unit" class="glass-input">
                @for (u of units; track u) {
                  <option [value]="u">{{ u }}</option>
                }
              </select>
            </div>

            <div>
              <label class="block text-xs font-medium text-ink-soft mb-1">Rate per unit (₹) *</label>
              <input type="number" min="0" step="0.01" formControlName="unitRate" (input)="recalcTotal()" class="glass-input num">
            </div>

            <div>
              <div class="flex items-center justify-between mb-1">
                <label class="text-xs font-medium text-ink-soft">Total cost (₹)</label>
                <label class="inline-flex items-center gap-1 text-[11px] text-ink-muted cursor-pointer">
                  <input type="checkbox" formControlName="isTotalOverridden" (change)="recalcTotal()">
                  <span>Override</span>
                </label>
              </div>
              <input type="number" min="0.01" step="0.01" formControlName="totalAmount"
                     [readonly]="!form.controls.isTotalOverridden.value"
                     class="glass-input num font-semibold">
            </div>

            <div>
              <label class="block text-xs font-medium text-ink-soft mb-1">Supplier / global vendor</label>
              <input formControlName="supplierName" list="globalMaterialVendors" class="glass-input" placeholder="Select or type supplier">
              <datalist id="globalMaterialVendors">
                @for (vName of vendorService.directoryNames(); track vName) {
                  <option [value]="vName"></option>
                }
              </datalist>
            </div>

            <div>
              <label class="block text-xs font-medium text-ink-soft mb-1">Payment mode & status</label>
              <div class="grid grid-cols-2 gap-2">
                <select formControlName="paymentMode" class="glass-input !text-xs">
                  @for (m of paymentModes; track m) {
                    <option [value]="m">{{ m }}</option>
                  }
                </select>
                <select formControlName="paymentStatus" class="glass-input !text-xs">
                  @for (s of paymentStatuses; track s) {
                    <option [value]="s">{{ s }}</option>
                  }
                </select>
              </div>
            </div>

            <div class="sm:col-span-2">
              <label class="block text-xs font-medium text-ink-soft mb-1">Remarks</label>
              <textarea rows="2" formControlName="remarks" class="glass-input" placeholder="Brand, grade, delivery challan no…"></textarea>
            </div>

            <div class="sm:col-span-2 flex justify-end gap-2 mt-3">
              <button type="button" (click)="closed.emit()" class="pill-btn">Cancel</button>
              <button type="submit" [disabled]="form.invalid || saving()" class="pill-btn-primary">
                {{ saving() ? 'Saving…' : 'Save material' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }
  `
})
export class MaterialModalComponent implements OnChanges {
  private readonly fb = inject(FormBuilder);
  readonly vendorService = inject(VendorService);

  @Input() open = false;
  @Input() projectName = '';
  @Input() material: MaterialRecord | null = null;
  @Output() closed = new EventEmitter<void>();
  @Output() saved = new EventEmitter<{
    purchaseDate: string;
    materialName: string;
    quantity: number;
    unit: string;
    unitRate: number;
    totalAmount: number;
    isTotalOverridden: boolean;
    supplierName: string | null;
    paymentMode: PaymentMode;
    paymentStatus: PaymentStatus;
    remarks: string | null;
  }>();

  readonly units = MATERIAL_UNITS;
  readonly paymentModes = PAYMENT_MODES;
  readonly paymentStatuses = PAYMENT_STATUSES;
  readonly saving = signal(false);

  readonly form = this.fb.nonNullable.group({
    purchaseDate: [new Date().toISOString().slice(0, 10), [Validators.required]],
    materialName: ['', [Validators.required]],
    quantity: [null as number | null, [Validators.required, Validators.min(0.001)]],
    unit: ['Bags', [Validators.required]],
    unitRate: [null as number | null, [Validators.required, Validators.min(0)]],
    totalAmount: [0, [Validators.required, Validators.min(0.01)]],
    isTotalOverridden: [false],
    supplierName: [''],
    paymentMode: ['UPI' as PaymentMode],
    paymentStatus: ['Paid' as PaymentStatus],
    remarks: ['']
  });

  ngOnChanges(): void {
    this.saving.set(false);
    if (this.open && this.vendorService.directoryNames().length === 0) {
      this.vendorService.list().subscribe();
    }
    if (this.material) {
      this.form.patchValue({
        purchaseDate: this.material.purchaseDate,
        materialName: this.material.materialName,
        quantity: this.material.quantity,
        unit: this.material.unit,
        unitRate: this.material.unitRate,
        totalAmount: this.material.totalAmount,
        isTotalOverridden: this.material.isTotalOverridden,
        supplierName: this.material.supplierName ?? '',
        paymentMode: this.material.paymentMode,
        paymentStatus: this.material.paymentStatus,
        remarks: this.material.remarks ?? ''
      });
    } else {
      this.form.reset({
        purchaseDate: new Date().toISOString().slice(0, 10),
        materialName: '',
        quantity: null,
        unit: 'Bags',
        unitRate: null,
        totalAmount: 0,
        isTotalOverridden: false,
        supplierName: '',
        paymentMode: 'UPI',
        paymentStatus: 'Paid',
        remarks: ''
      });
    }
  }

  recalcTotal(): void {
    const v = this.form.getRawValue();
    if (!v.isTotalOverridden) {
      const total = Math.round(Number(v.quantity || 0) * Number(v.unitRate || 0) * 100) / 100;
      this.form.patchValue({ totalAmount: total }, { emitEvent: false });
    }
  }

  onBackdrop(ev: MouseEvent): void {
    if (ev.target === ev.currentTarget) this.closed.emit();
  }

  submit(): void {
    if (this.form.invalid) return;
    this.saving.set(true);
    const v = this.form.getRawValue();
    this.saved.emit({
      purchaseDate: v.purchaseDate,
      materialName: v.materialName.trim(),
      quantity: Number(v.quantity),
      unit: v.unit,
      unitRate: Number(v.unitRate),
      totalAmount: Number(v.totalAmount),
      isTotalOverridden: v.isTotalOverridden,
      supplierName: v.supplierName.trim() || null,
      paymentMode: v.paymentMode,
      paymentStatus: v.paymentStatus,
      remarks: v.remarks.trim() || null
    });
  }
}