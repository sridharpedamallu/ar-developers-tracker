import { Component, EventEmitter, Input, OnChanges, Output, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { LucideX } from '@lucide/angular';
import { VENDOR_TYPES, Vendor, VendorType } from '../../core/models/vendor.models';

@Component({
  selector: 'app-vendor-modal',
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
              {{ vendor ? 'Edit vendor' : 'Add vendor' }}
            </h2>
            <button type="button" (click)="closed.emit()"
                    class="w-7 h-7 rounded-full bg-black/5 hover:bg-black/10 grid place-items-center text-ink-muted">
              <svg lucideX class="w-4 h-4"></svg>
            </button>
          </div>

          <form [formGroup]="form" (ngSubmit)="submit()" class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label class="block text-xs font-medium text-ink-soft mb-1">Vendor / business name *</label>
              <input formControlName="name" class="glass-input" placeholder="e.g. Sri Lakshmi Cement Traders">
            </div>

            <div>
              <label class="block text-xs font-medium text-ink-soft mb-1">Contact person</label>
              <input formControlName="contactPerson" class="glass-input" placeholder="e.g. Venkat Rao">
            </div>

            <div>
              <label class="block text-xs font-medium text-ink-soft mb-1">Phone number</label>
              <input type="tel" formControlName="phone" class="glass-input" placeholder="+91 98480 00000">
            </div>

            <div>
              <label class="block text-xs font-medium text-ink-soft mb-1">Email</label>
              <input type="email" formControlName="email" class="glass-input" placeholder="accounts@vendor.in">
            </div>

            <div>
              <label class="block text-xs font-medium text-ink-soft mb-1">GSTIN</label>
              <input formControlName="gstin" class="glass-input uppercase num" placeholder="37AAAAA0000A1Z5">
            </div>

            <div>
              <label class="block text-xs font-medium text-ink-soft mb-1">Vendor type</label>
              <select formControlName="vendorType" class="glass-input">
                @for (t of vendorTypes; track t) {
                  <option [value]="t">{{ t }}</option>
                }
              </select>
            </div>

            <div class="sm:col-span-2">
              <label class="block text-xs font-medium text-ink-soft mb-1">Address</label>
              <textarea rows="2" formControlName="address" class="glass-input" placeholder="Shop/office address…"></textarea>
            </div>

            <div class="sm:col-span-2">
              <label class="block text-xs font-medium text-ink-soft mb-1">Remarks</label>
              <textarea rows="2" formControlName="remarks" class="glass-input" placeholder="Payment terms, bank notes, or specialties…"></textarea>
            </div>

            <div class="sm:col-span-2 flex justify-end gap-2 mt-3">
              <button type="button" (click)="closed.emit()" class="pill-btn">Cancel</button>
              <button type="submit" [disabled]="form.invalid || saving()" class="pill-btn-primary">
                {{ saving() ? 'Saving…' : 'Save vendor' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }
  `
})
export class VendorModalComponent implements OnChanges {
  private readonly fb = inject(FormBuilder);

  @Input() open = false;
  @Input() vendor: Vendor | null = null;
  @Output() closed = new EventEmitter<void>();
  @Output() saved = new EventEmitter<{
    name: string;
    contactPerson: string | null;
    phone: string | null;
    email: string | null;
    gstin: string | null;
    vendorType: VendorType;
    address: string | null;
    remarks: string | null;
  }>();

  readonly vendorTypes = VENDOR_TYPES;
  readonly saving = signal(false);

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    contactPerson: [''],
    phone: [''],
    email: [''],
    gstin: [''],
    vendorType: ['Material supplier' as VendorType],
    address: [''],
    remarks: ['']
  });

  ngOnChanges(): void {
    this.saving.set(false);
    if (this.vendor) {
      this.form.patchValue({
        name: this.vendor.name,
        contactPerson: this.vendor.contactPerson ?? '',
        phone: this.vendor.phone ?? '',
        email: this.vendor.email ?? '',
        gstin: this.vendor.gstin ?? '',
        vendorType: this.vendor.vendorType,
        address: this.vendor.address ?? '',
        remarks: this.vendor.remarks ?? ''
      });
    } else {
      this.form.reset({
        name: '',
        contactPerson: '',
        phone: '',
        email: '',
        gstin: '',
        vendorType: 'Material supplier',
        address: '',
        remarks: ''
      });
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
      name: v.name.trim(),
      contactPerson: v.contactPerson.trim() || null,
      phone: v.phone.trim() || null,
      email: v.email.trim() || null,
      gstin: v.gstin.trim().toUpperCase() || null,
      vendorType: v.vendorType,
      address: v.address.trim() || null,
      remarks: v.remarks.trim() || null
    });
  }
}